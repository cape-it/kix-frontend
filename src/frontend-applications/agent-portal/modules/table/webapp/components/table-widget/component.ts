/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { UIFilterCriterion } from '../../../../../model/UIFilterCriterion';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { ComponentInput } from './ComponentInput';
import { TableWidgetConfiguration } from '../../../../../model/configuration/TableWidgetConfiguration';
import { EventService } from '../../../../../modules/base-components/webapp/core/EventService';
import { ActionFactory } from '../../../../../modules/base-components/webapp/core/ActionFactory';
import { KIXObjectPropertyFilter } from '../../../../../model/KIXObjectPropertyFilter';
import { KIXModulesService } from '../../../../../modules/base-components/webapp/core/KIXModulesService';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { TableConfiguration } from '../../../../../model/configuration/TableConfiguration';
import { ApplicationEvent } from '../../../../base-components/webapp/core/ApplicationEvent';
import { ClientStorageService } from '../../../../base-components/webapp/core/ClientStorageService';
import { IContextListener } from '../../../../base-components/webapp/core/IContextListener';
import { Table } from '../../../model/Table';
import { TableEvent } from '../../../model/TableEvent';
import { TableEventData } from '../../../model/TableEventData';
import { TableFactoryService } from '../../core/factory/TableFactoryService';
import { FormValueProperty } from '../../../../object-forms/model/FormValueProperty';
import { ObjectFormValue } from '../../../../object-forms/model/FormValues/ObjectFormValue';
import { ObjectFormEvent } from '../../../../object-forms/model/ObjectFormEvent';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { AdditionalContextInformation } from '../../../../base-components/webapp/core/AdditionalContextInformation';
import { AgentService } from '../../../../user/webapp/core/AgentService';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { DataViewService } from '../../core/DataViewService';
import { WidgetSize } from '../../../../../model/configuration/WidgetSize';
import { BackendNotification } from '../../../../../model/BackendNotification';
import { NotificationHandler } from '../../../../base-components/webapp/core/NotificationHandler';
import { AdminContext } from '../../../../../modules/admin/webapp/core/AdminContext';
import { ContextEvents } from '../../../../../modules/base-components/webapp/core/ContextEvents';

class Component extends AbstractMarkoComponent<ComponentState> {

    private additionalFilterCriteria: UIFilterCriterion[] = [];
    private objectType: KIXObjectType | string;
    private configuredTitle: boolean = true;
    private useContext: boolean = true;
    private contextListener: IContextListener;
    private prepareTitleTimeout: any;
    private formBindingIds: Map<string, string>;

    public resetFilterTitle: string;

    public onCreate(input: any): void {
        super.onCreate(input, 'table-widget');
        this.state = new ComponentState();
    }

    public onInput(input: ComponentInput): void {
        super.onInput(input);
        this.state.instanceId = input.instanceId;
        this.configuredTitle = typeof input.title !== 'undefined';
        if (this.configuredTitle) {
            this.state.title = input.title;
        }

        this.useContext = typeof input.useContext !== 'undefined' ? input.useContext : true;
        if (!this.useContext) {
            this.state.widgetConfiguration = input.widgetConfiguration;
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.filterPlaceholder = await TranslationService.translate(this.state.filterPlaceholder);
        this.resetFilterTitle = await TranslationService.translate('Translatable#Reset table filters');
        this.additionalFilterCriteria = [];

        if (this.useContext) {
            this.state.widgetConfiguration = await this.context?.getWidgetConfiguration(this.state.instanceId);
        }
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Show filter', 'Translatable#Table'
        ]);

        if (this.state.widgetConfiguration?.configuration) {
            const settings = this.state.widgetConfiguration.configuration as TableWidgetConfiguration;

            const configuredWidget = await this.context?.getConfiguredWidget(this.state.instanceId);
            this.state.isLarge = configuredWidget ? configuredWidget.size === WidgetSize.LARGE : true;

            await this.initViews(settings?.objectType);

            this.state.showFilter = typeof settings.showFilter !== 'undefined' ? settings.showFilter : true;
            this.state.showFilterInBody = Boolean(settings.showFilterInBody);
            this.state.icon = this.state.widgetConfiguration.icon;
            this.state.predefinedTableFilter = settings.predefinedTableFilters ? settings.predefinedTableFilters : [];
            await this.prepare();
            this.state.showFilterReset = this.state.table?.isFiltered();
            this.initEventSubscriber();
            this.state.filterValue = this.state.table ? this.state.table.getFilterValue() : null;
            this.prepareContextDependency(settings);
            await this.prepareFormDependency();
            this.state.loading = false;
        } else {
            this.state.error = await TranslationService.translate(`Translatable#No widget configuration available: ${this.state.instanceId}!`);
        }
    }

    private async initViews(objectType: KIXObjectType | string): Promise<void> {
        if (!this.state.isLarge) {
            return;
        }

        const widgetType = this.context.widgetService.getWidgetType(this.state.instanceId, this.context);
        const views = DataViewService.getInstance().getDataViews(objectType, widgetType);

        this.state.dataViews = views;
        this.state.hasViews = views.length > 0;

        const prefId = `table-widget-view-${this.state.instanceId}`;
        const viewPref = await AgentService.getInstance().getUserPreference(prefId);
        if (this.state.dataViews.some((v) => v.id === viewPref?.Value)) {
            this.state.activeViewId = viewPref.Value;
        }
    }

    public toggleView(viewId: string): void {
        this.state.activeViewId = viewId;
        const prefId = `table-widget-view-${this.state.instanceId}`;
        AgentService.getInstance().setPreferences([[prefId, viewId]]);
    }

    private initEventSubscriber(): void {
        const settings = this.state.widgetConfiguration.configuration as TableWidgetConfiguration;
        super.registerEventSubscriber(
            async function (data: any, eventId: string): Promise<void> {
                if (data?.tableId === this.state.table?.getTableId()) {
                    if (eventId === TableEvent.TABLE_FILTERED) {
                        this.state.showFilterReset = this.state.table.isFiltered();
                    } else if (eventId === TableEvent.RELOADED) {
                        this.state.showFilterReset = this.state.table.isFiltered();
                        if (
                            settings && settings.resetFilterOnReload &&
                            !this.state.table.isBackendFilterSupported()
                        ) {
                            const filterComponent = (this as any).getComponent('table-widget-filter');
                            if (filterComponent) {
                                filterComponent.reset();
                            }
                        }

                        this.setObjectList();
                        this.prepareTitle();
                    } else {
                        if (eventId === TableEvent.TABLE_READY) {
                            this.state.showFilterReset = this.state.table.isFiltered();
                            if (this.state.table.isFiltered()) {
                                this.state.filterCount = this.state.table.getRowCount();
                                this.state.filterValue = this.state.table.getFilterValue();
                            } else {
                                this.state.filterCount = null;
                                this.state.filterValue = null;
                            }

                            this.setObjectList();
                            this.prepareTitle();
                        }
                        this.context.widgetService.updateActions(this.state.instanceId);
                    }
                }
            },
            [
                TableEvent.TABLE_READY,
                TableEvent.ROW_SELECTION_CHANGED,
                TableEvent.RELOADED,
                TableEvent.TABLE_FILTERED
            ]
        );

        // tables in AdminContext dont get objectLists from context, but have to react when
        // relevant object type has changes
        const isContextDependent = this.state.widgetConfiguration.contextDependent ||
            this.state.widgetConfiguration.contextObjectDependent;
        if (!isContextDependent && this.context instanceof AdminContext) {
            super.registerEventSubscriber(
                async function (data: any, eventId: string): Promise<void> {
                    let objectType = data?.objectType;
                    if (!objectType && data instanceof BackendNotification) {
                        objectType = NotificationHandler.getObjectType(data.Namespace);
                    }
                    if (objectType === this.objectType) {
                        EventService.getInstance().publish(ContextEvents.CONTEXT_UPDATE_REQUIRED, this.context);
                    }
                },
                [
                    ApplicationEvent.OBJECT_CREATED,
                    ApplicationEvent.OBJECT_UPDATED,
                    ApplicationEvent.OBJECT_DELETED
                ]
            );
        }
    }

    private async prepare(): Promise<void> {
        this.prepareHeader();
        await this.prepareTable();
        this.prepareActions();
        this.setObjectList();
        this.prepareTitle();
    }

    public resetFilter(event: any): void {
        this.state.table.resetFilter(true);
        let focusElement: any;
        const isEnterKey = event?.key === 'Enter';
        if (isEnterKey) {
            focusElement = document.activeElement;
        }
        const filterComponent = (this as any).getComponent('table-widget-filter');
        if (filterComponent) {
            filterComponent.reset();
        }
        this.state.filterCount = null;
        this.state.filterValue = null;
        this.setObjectList();
        this.prepareTitle();
        if (isEnterKey) {
            if (focusElement) {
                const closestFilter = focusElement.closest('div.widget-filter').querySelector('button.kix-icon-filter');
                (closestFilter as any).focus({ focusVisible: true });
            }
        }
    }

    private prepareContextDependency(settings: TableWidgetConfiguration): void {
        const isContextDependent = this.state.widgetConfiguration.contextDependent ||
            this.state.widgetConfiguration.contextObjectDependent;

        this.contextListener = {
            sidebarLeftToggled: (): void => { return; },
            filteredObjectListChanged: (): void => { return; },
            objectChanged: (
                objectId: number, object: KIXObject, objectType: KIXObjectType | string
            ): void => {
                if (isContextDependent && objectType === this.objectType) {
                    this.reloadTable(settings);
                }
            },
            objectListChanged: async (objectType: KIXObjectType | string): Promise<void> => {
                if (isContextDependent && objectType === this.objectType) {
                    await this.reloadTable(settings);
                }
            },
            sidebarRightToggled: (): void => { return; },
            scrollInformationChanged: (objectType: KIXObjectType | string, objectId: string | number): void => {
                this.scrollToRow(objectType, objectId);
            },
            additionalInformationChanged: (key: string, value: any): void => {
                if (key === AdditionalContextInformation.OBJECT_DEPENDENCY) {
                    this.reloadTable(settings, true);
                }
            }
        };

        super.registerEventSubscriber(
            async function (data: any, eventId: string): Promise<void> {
                if (data?.tableId === this.state.table?.getTableId()) {
                    const isdependent = this.state.widgetConfiguration.contextDependent;
                    if (eventId === TableEvent.COLUMN_FILTERED && isdependent) {
                        this.setFilteredObjectListToContext();
                    } else {
                        this.context.widgetService.updateActions(this.state.instanceId);
                    }
                }
            },
            [TableEvent.COLUMN_FILTERED]
        );

        this.context?.registerListener('table-widget-' + this.state.instanceId, this.contextListener);
    }

    private async reloadTable(settings: TableWidgetConfiguration, byDependency?: boolean): Promise<void> {
        if (this.state.table?.isFiltered()) {
            if (settings?.resetFilterOnReload && !this.state.table.isBackendFilterSupported()) {
                this.state.table.resetFilter();
                const filterComponent = (this as any).getComponent('table-widget-filter');
                filterComponent?.reset();
            } else {
                this.state.filterValue = this.state.table.getFilterValue();
            }
        }

        if (this.state.table && !byDependency) {
            await this.state.table.reload();
        } else {
            await this.prepare();
        }
    }

    private async prepareFormDependency(): Promise<void> {
        if (this.state.widgetConfiguration.formDependent) {
            this.formBindingIds = new Map();
            super.registerEventSubscriber(
                async function (data: any, eventId: string): Promise<void> {
                    if (data?.tableId === this.state.table?.getTableId()) {
                        this.context.widgetService.updateActions(this.state.instanceId);
                    } else if (
                        eventId === ObjectFormEvent.OBJECT_FORM_VALUE_MAPPER_INITIALIZED
                        && this.formBindingIds.size
                    ) {
                        if (data.contextInstanceId === this.contextInstanceId) {
                            this.addFormBindings();
                        }
                    }
                },
                [ObjectFormEvent.OBJECT_FORM_VALUE_MAPPER_INITIALIZED]
            );
            // add bindings if mapper already initialized
            await this.addFormBindings();
        }
    }

    private async addFormBindings(): Promise<void> {
        const formHandler = await this.context.getFormManager().getObjectFormHandler();
        const formDependencyProperties = [...this.state.widgetConfiguration.formDependencyProperties || []];
        const settings = this.state.widgetConfiguration.configuration as TableWidgetConfiguration;
        const tableConfiguration = settings?.configuration as TableConfiguration;
        const relevantHandlerIds = this.addAdditionalDependenciesAndGetRelevantHandlerIds(
            formDependencyProperties, tableConfiguration
        );
        if (formDependencyProperties.length) {
            for (const property of formDependencyProperties) {
                const formValue = formHandler?.objectFormValueMapper?.findFormValue(property);
                if (formValue) {
                    // remove "old" bindings (prevent double entries)
                    if (this.formBindingIds.has(property)) {
                        formValue.removePropertyBinding([this.formBindingIds.get(property)]);
                    }
                    const formBindingId = formValue.addPropertyBinding(
                        FormValueProperty.VALUE,
                        (value: ObjectFormValue) => {
                            this.state.table?.reload(undefined, undefined, relevantHandlerIds);
                        }
                    );
                    this.formBindingIds.set(property, formBindingId);
                }
            }
        }
    }

    private addAdditionalDependenciesAndGetRelevantHandlerIds(
        properties: string[], tableConfiguration: TableConfiguration
    ): string[] {
        const handlerIds = [];
        if (
            Array.isArray(tableConfiguration?.additionalTableObjectsHandler)
            && tableConfiguration?.additionalTableObjectsHandler.length
        ) {
            tableConfiguration.additionalTableObjectsHandler.forEach((handlerConfig) => {
                if (handlerConfig.dependencyProperties?.length) {
                    handlerConfig.dependencyProperties.forEach((dp) => {
                        if (!properties.some((p) => p === dp)) {
                            properties.push(dp);
                        }
                    });
                }
                handlerIds.push(handlerConfig.id);
            });
        }
        return handlerIds;
    }

    public onDestroy(): void {
        super.onDestroy();
        this.context.widgetService.unregisterActions(this.state.instanceId);
        this.context?.unregisterListener('table-widget-' + this.state.instanceId);
    }

    private async prepareHeader(): Promise<void> {
        const settings = this.state.widgetConfiguration.configuration as TableWidgetConfiguration;
        if (settings && settings.headerComponents) {
            this.state.headerTitleComponents = settings.headerComponents;
        }
    }

    private setObjectList(): void {
        this.state.objects = this.state.table?.getRows().map((r) => r.getRowObject().getObject()) || [];
    }

    private prepareTitle(): void {

        if (this.prepareTitleTimeout) {
            window.clearTimeout(this.prepareTitleTimeout);
        }

        this.prepareTitleTimeout = setTimeout(async () => {
            let countString = '';
            let count = 0;

            // only show count, if rows are "present" / objects found
            if (this.state.table?.getRowCount()) {

                // get total, if not set, use all rows (but consider frontend filtering = "not all")
                count = this.state.table?.getContentProvider()?.totalCount ||
                    this.state.table?.getRowCount(this.state.table.isBackendFilterSupported()) || 0;
                countString = `${count}`;

                // if current loaded (page) < total, show actually loaded of total
                // use current count, if not set use "total"
                const currentLimit = this.state.table?.getContentProvider()?.currentLimit || count;
                if (currentLimit < count) {
                    // use actul row count, because currentCount could be lager (based on pagesize)
                    // e.g. current limit is 20 but only 18 objects (rows) exist
                    const visibleRows = this.state.table?.getRowCount();
                    countString = `${visibleRows}/${count}`;
                }
            }

            if (!this.configuredTitle) {
                let title = this.context.widgetService.getWidgetTitle(this.state.instanceId);
                if (!title) {
                    title = this.state.widgetConfiguration ? this.state.widgetConfiguration.title : '';
                }
                title = await TranslationService.translate(title);
                countString = count > 0 ? ' (' + countString + ')' : '';
                this.state.title = title + countString;
            }
        }, 200);
    }

    private async prepareTable(): Promise<void> {
        const settings = this.state.widgetConfiguration.configuration as TableWidgetConfiguration;
        const tableConfiguration = settings?.configuration as TableConfiguration;
        if (settings?.objectType || tableConfiguration?.objectType) {
            this.objectType = tableConfiguration?.objectType || settings.objectType;

            const table = await TableFactoryService.getInstance().createTable(
                `table-widget-${this.state.instanceId}`, this.objectType,
                tableConfiguration, null, this.contextInstanceId, true,
                tableConfiguration ? tableConfiguration.toggle : true,
                settings.shortTable, false, !settings.cache, null,
                this.state.widgetConfiguration.contextDependent
            );

            const tableState = table?.loadTableState();

            if (settings.sort && !table?.hasSortByTableState()) {
                const sortColumnId = tableState?.sortColumnId ?? settings.sort[0];
                const sortOrder = tableState?.sortOrder ?? settings.sort[1];
                table?.setSort(sortColumnId, sortOrder);
            }

            await table?.initialize();

            if (table?.getFilterCriteria()) {
                this.state.predefinedFilterName = ClientStorageService.getOption(`${table?.getTableId()}-predefinedfilter`);
            } else {
                ClientStorageService.deleteState(`${table?.getTableId()}-predefinedfilter`);
            }

            this.state.table = table;
        }
    }

    private async prepareActions(): Promise<void> {
        if (this.state.widgetConfiguration) {
            this.state.actions = await ActionFactory.getInstance().generateActions(
                this.state.widgetConfiguration.actions, this.state.table, this.context.instanceId
            );

            this.context.widgetService.registerActions(this.state.instanceId, this.state.actions);
        }
    }

    public async filter(textFilterValue?: string, filter?: KIXObjectPropertyFilter): Promise<void> {
        if (this.state.table && !this.state.isFiltering) {
            this.state.isFiltering = true;
            this.state.filterValue = textFilterValue;
            const predefinedCriteria = filter ? filter.criteria : [];
            const newFilter = [...predefinedCriteria, ...this.additionalFilterCriteria];

            this.state.table.setFilter(textFilterValue, newFilter);
            await this.state.table.filter();
            this.state.isFiltering = false;

            if (filter) {
                this.state.predefinedFilterName = filter.name;
                ClientStorageService.setOption(`${this.state.table.getTableId()}-predefinedfilter`, filter.name);
            } else {
                this.state.predefinedFilterName = null;
                ClientStorageService.deleteState(`${this.state.table.getTableId()}-predefinedfilter`);
            }

            if (this.state.widgetConfiguration?.contextDependent) {
                this.setFilteredObjectListToContext();
            }

            this.setObjectList();
            this.prepareTitle();
        }
    }

    private scrollToRow(objectType: KIXObjectType | string, objectId: string | number): void {
        if (this.state.table.getObjectType() === objectType) {
            const row = this.state.table.getRowByObjectId(objectId);
            if (row) {
                EventService.getInstance().publish(
                    TableEvent.SCROLL_TO_AND_TOGGLE_ROW,
                    new TableEventData(this.state.table.getTableId(), row.getRowId())
                );
            }
        }
    }

    public getTemplate(componentId: string): any {
        return componentId ? KIXModulesService.getComponentTemplate(componentId) : null;
    }

    public getTable(): Table {
        return this.state.table;
    }

    private setFilteredObjectListToContext(): void {
        const filteredObjects = this.state.table?.getRows()?.map((r) => r.getRowObject()?.getObject());
        this.context?.setFilteredObjectList(this.state.table.getObjectType(), filteredObjects);
    }

}

module.exports = Component;
