/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { KIXModulesService } from '../../../../../../../base-components/webapp/core/KIXModulesService';
import { ServiceRegistry } from '../../../../../../../base-components/webapp/core/ServiceRegistry';
import { Column } from '../../../../../../model/Column';
import { TableEvent } from '../../../../../../model/TableEvent';
import { ValueState } from '../../../../../../model/ValueState';
import { TableCSSHandlerRegistry } from '../../../../../core/css-handler/TableCSSHandlerRegistry';
import { IKIXObjectService } from '../../../../../../../base-components/webapp/core/IKIXObjectService';
import { RoutingService } from '../../../../../../../base-components/webapp/core/RoutingService';

class Component extends AbstractMarkoComponent<ComponentState> {

    private column: Column;

    public onCreate(input: any): void {
        super.onCreate(input, 'kix-table/table-body/table-row/table-cell');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.column = input.column;
        this.state.cell = input.cell;
        this.initCellComponent();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        if (this.state.cell) {
            await this.state.cell.getValue().initDisplayValue(this.state.cell);
            this.state.value = this.state.cell.getDisplayValue();
        }

        this.initCellComponent();

        this.state.loading = false;
        super.registerEventSubscriber(
            function (data: string, eventId: string): void {
                if (data === this.state.cell?.getValue()?.instanceId) {
                    (this as any).setStateDirty();
                    setTimeout(() => this.state.loading = false, 5);
                } else if (eventId === TableEvent.ROW_VALUE_STATE_CHANGED) {
                    this.setValueStateClass();
                }
            },
            [
                TableEvent.DISPLAY_VALUE_CHANGED,
                TableEvent.ROW_VALUE_STATE_CHANGED
            ]
        );
    }

    private initCellComponent(): void {
        if (this.column) {
            const componentId = this.column.getColumnConfiguration().componentId;
            this.state.showDefaultCell = !componentId || componentId === '';
            this.state.asLink = this.column.getColumnConfiguration().asLink || false;
        }

        if (this.state.cell) {
            const table = this.state.cell.getRow().getTable();
            const tableConfiguration = table.getTableConfiguration();
            const object = this.state.cell.getRow().getRowObject().getObject();
            if (tableConfiguration?.routingConfiguration) {
                this.state.object = object;
                this.state.routingConfiguration = tableConfiguration.routingConfiguration;
            } else if (object?.KIXObjectType) {
                const service = ServiceRegistry.getServiceInstance<IKIXObjectService>(object.KIXObjectType);
                if (service) {
                    this.state.routingConfiguration = service.getObjectRoutingConfiguration(
                        object, this.column.getColumnConfiguration().property
                    );
                }
            }

            if (
                this.state.routingConfiguration?.objectIdProperty
                && object
            ) {

                this.state.objectId = RoutingService.getObjectId(object, this.state.routingConfiguration);
            }

            this.setValueStateClass();
        }
    }

    public getCellTemplate(): any {
        if (this.column) {
            return KIXModulesService.getComponentTemplate(
                this.column.getColumnConfiguration().componentId
            );
        }
        return undefined;
    }

    private async setValueStateClass(): Promise<void> {
        if (!this.state.cell) {
            this.state.stateClasses = [];
            return;
        }

        let classes = [];
        const cell = this.state.cell;
        const value = cell.getValue();
        const state = value?.state && value?.state !== ValueState.NONE
            ? value.state
            : cell.getRow().getRowObject().getValueState();

        if (state) {
            switch (state) {
                case ValueState.CHANGED:
                    classes.push('cell-value-changed');
                    break;
                case ValueState.DELETED:
                    classes.push('cell-value-deleted');
                    break;
                case ValueState.NEW:
                    classes.push('cell-value-new');
                    break;
                case ValueState.NOT_EXISTING:
                    classes.push('cell-value-not-existing');
                    break;
                case ValueState.HIGHLIGHT_ERROR:
                    classes.push('cell-value-highlight_error');
                    break;
                case ValueState.HIGHLIGHT_REMOVED:
                    classes.push('cell-value-highlight_removed');
                    break;
                case ValueState.HIGHLIGHT_UNAVAILABLE:
                    classes.push('cell-value-highlight_unavailable');
                    break;
                case ValueState.HIGHLIGHT_SUCCESS:
                    classes.push('cell-value-highlight_success');
                    break;
                default:
            }
        }

        const object = cell.getRow().getRowObject().getObject();
        if (object) {
            const objectType = cell.getRow().getTable().getObjectType();
            const cssHandler = TableCSSHandlerRegistry.getObjectCSSHandler(objectType);
            if (cssHandler) {
                for (const handler of cssHandler) {
                    const valueClasses = await handler.getValueCSSClasses(object, value);
                    valueClasses.forEach((c) => classes.push(c));
                }
            }

            const commonHandler = TableCSSHandlerRegistry.getCommonCSSHandler();
            for (const h of commonHandler) {
                const valueClasses = await h.getValueCSSClasses(object, value);
                classes = [...classes, ...valueClasses];
            }
        }

        this.state.stateClasses = classes;
    }

    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
