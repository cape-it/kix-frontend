/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { TableFactory } from './TableFactory';
import { TableConfiguration } from '../../../../../model/configuration/TableConfiguration';
import { IColumnConfiguration } from '../../../../../model/configuration/IColumnConfiguration';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { Context } from '../../../../../model/Context';
import { IdService } from '../../../../../model/IdService';
import { ContextEvents } from '../../../../base-components/webapp/core/ContextEvents';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { IEventSubscriber } from '../../../../base-components/webapp/core/IEventSubscriber';
import { Table } from '../../../model/Table';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { AdditionalContextInformation } from '../../../../base-components/webapp/core/AdditionalContextInformation';
import { KIXObjectProperty } from '../../../../../model/kix/KIXObjectProperty';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { SessionAPIClient } from '../../../../../api-client/session/Session';
import { UIComponentPermission } from '../../../../../model/UIComponentPermission';
import { CRUD } from '../../../../../../../server/model/rest/CRUD';
import { TableEvent } from '../../../model/TableEvent';
import { TableEventData } from '../../../model/TableEventData';
import { AdminContext } from '../../../../admin/webapp/core/AdminContext';
import { SysConfigService } from '../../../../sysconfig/webapp/core';

export class TableFactoryService {

    private static INSTANCE: TableFactoryService;

    private readonly subscriber: IEventSubscriber;
    private readonly tableDeps: Map<string, string>;

    public static getInstance(): TableFactoryService {
        if (!TableFactoryService.INSTANCE) {
            TableFactoryService.INSTANCE = new TableFactoryService();
        }

        return TableFactoryService.INSTANCE;
    }

    private constructor() {
        this.subscriber = {
            eventSubscriberId: IdService.generateDateBasedId('TableFactoryService'),
            eventPublished: function (context: Context): void {
                this.deleteContextTables(context?.contextId, undefined, true);
            }.bind(this)
        };
        EventService.getInstance().subscribe(ContextEvents.CONTEXT_REMOVED, this.subscriber);
        this.tableDeps = new Map();
    }

    public deleteContextTables(
        contextInstanceId: string, objectType?: KIXObjectType | string, keepState?: boolean
    ): void {
        if (this.contextTableInstances.has(contextInstanceId)) {
            let destroyCount = this.contextTableInstances.get(contextInstanceId).size;
            this.contextTableInstances.get(contextInstanceId).forEach((table) => {
                if (
                    !objectType
                    || table.getObjectType() === objectType
                ) {
                    table.destroy();
                    destroyCount--;
                    if (!keepState) {
                        table.deleteTableState();
                    }
                }
            });
            if (!destroyCount) {
                this.contextTableInstances.delete(contextInstanceId);
            }
        }
    }

    public resetFilterOfContextTables(
        contextId: string, objectType?: KIXObjectType | string
    ): void {
        if (this.contextTableInstances.has(contextId)) {
            this.contextTableInstances.get(contextId).forEach((table) => {
                if (!objectType) {
                    table.resetFilter();
                } else if (table.getObjectType() === objectType) {
                    table.resetFilter();
                }
            });
            this.contextTableInstances.delete(contextId);
        }
    }

    private factories: TableFactory[] = [];

    private contextTableInstances: Map<string, Map<string, Table>> = new Map();

    public registerFactory(factory: TableFactory): void {
        if (this.factories.some((f) => f.isFactoryFor(factory.objectType))) {
            console.warn(`Redudant TableFactory for type ${factory.objectType}`);
        }

        this.factories.push(factory);
    }

    public getTableFactory<T extends TableFactory>(objectType: KIXObjectType | string): T {
        const factory = this.factories.find((f) => f.isFactoryFor(objectType));
        return factory as T;
    }

    public getTable(contextInstanceId: string, tableKey: string): Table {
        return this.contextTableInstances?.get(contextInstanceId)?.get(tableKey);
    }

    // eslint-disable-next-line max-lines-per-function
    public async createTable(
        tableKey: string, objectType: KIXObjectType | string, tableConfiguration?: TableConfiguration,
        objectIds?: Array<number | string>, contextInstanceId?: string, defaultRouting?: boolean,
        defaultToggle?: boolean, short: boolean = false, reload: boolean = true, recreate: boolean = true,
        objects: KIXObject[] = null, contextDependent?: boolean
    ): Promise<Table> {
        let table: Table;

        let context: Context;
        if (contextInstanceId) {
            context = ContextService.getInstance().getContextInstances().find(
                (c) => c.instanceId === contextInstanceId
            );
        }
        if (!context) {
            context = ContextService.getInstance().getActiveContext();
        }
        let tableContextInstanceId: string;
        if (context) {
            tableContextInstanceId = context.instanceId;

            let dependency = context.getAdditionalInformation(AdditionalContextInformation.OBJECT_DEPENDENCY);
            if (Array.isArray(dependency)) {
                dependency = dependency.toString();
            }
            if (dependency !== this.tableDeps.get(tableKey)) {
                this.tableDeps.set(tableKey, dependency);
                recreate = true;
            }

            if (!recreate && this.contextTableInstances.has(tableContextInstanceId)) {
                const tableInstances = this.contextTableInstances.get(tableContextInstanceId);
                if (tableInstances.has(tableKey)) {
                    table = tableInstances.get(tableKey);
                    if (reload) {
                        await table.reload(true);
                    }
                }
            }
        }

        if (!table) {
            const factory = this.factories.find((f) => f.isFactoryFor(objectType));
            if (factory) {
                table = await factory.createTable(
                    tableKey, tableConfiguration, objectIds, contextInstanceId,
                    defaultRouting, defaultToggle, short, objectType, objects
                );
                if (typeof contextDependent !== 'undefined') {
                    table.setContextDependent(contextDependent);
                }

                if (context?.getConfiguration()?.application === 'agent-portal') {
                    const allowed = await SessionAPIClient.checkPermissions(
                        [
                            new UIComponentPermission('system/config', [CRUD.READ]),
                            new UIComponentPermission('objecttags', [CRUD.READ, CRUD.CREATE])
                        ]
                    );
                    const objectTypes = await KIXObjectService.prepareObjectTagTypes();
                    if (
                        objectTypes.has(objectType) && table.getTableConfiguration().showTags
                        && !table.getColumn(KIXObjectProperty.OBJECT_TAGS)
                        && allowed
                    ) {
                        table.addAdditionalColumns(
                            [factory.getDefaultColumnConfiguration(KIXObjectProperty.OBJECT_TAGS)]
                        );
                    }

                    if (context instanceof AdminContext) {
                        const agentPortalConfig = await SysConfigService.getInstance().getPortalConfiguration()
                            .catch(() => null);
                        if (agentPortalConfig?.showIdColumnInAdminTables !== false) {
                            table.addAdditionalColumns(
                                [factory.getDefaultColumnConfiguration(KIXObjectProperty.OBJECT_ID)], true
                            );
                        }
                    }
                }

                if (tableContextInstanceId) {
                    if (!this.contextTableInstances.has(tableContextInstanceId)) {
                        this.contextTableInstances.set(tableContextInstanceId, new Map());
                    }
                    this.contextTableInstances.get(tableContextInstanceId).set(tableKey, table);
                    const eventData = new TableEventData(table.getTableId(), null, null, table);
                    EventService.getInstance().publish(TableEvent.TABLE_INSTANCE_REGISTERED, eventData);
                }
            }
        }
        return table;
    }

    public destroyTable(tableKey: string, asRegEx: boolean = false): void {
        for (const contextTableList of this.contextTableInstances) {
            if (contextTableList[1]) {
                if (asRegEx) {
                    const tabelKeyRegex = new RegExp(tableKey);
                    contextTableList[1].forEach((table, key) => {
                        if (key.match(tabelKeyRegex)) {
                            table.destroy();
                            contextTableList[1].delete(key);
                        }
                    });
                } else if (contextTableList[1].has(tableKey)) {
                    contextTableList[1].get(tableKey).destroy();
                    contextTableList[1].delete(tableKey);
                    break;
                }
            }
        }
    }

    public getDefaultColumnConfiguration(objectType: KIXObjectType | string, property: string): IColumnConfiguration {
        const factory = this.factories.find((f) => f.objectType === objectType);
        return factory ? factory.getDefaultColumnConfiguration(property) : null;
    }

    public async prepareTableLoadingOptions(loadingOptions: KIXObjectLoadingOptions, table: Table): Promise<void> {
        const factory = this.factories.find((f) => f.objectType === table.getObjectType());
        await factory.prepareTableLoadingOptions(loadingOptions, table);
    }
}
