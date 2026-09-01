/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* eslint-disable max-lines-per-function */
/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextService } from '../../../../../../base-components/webapp/core/ContextService';
import { EventService } from '../../../../../../base-components/webapp/core/EventService';
import { RoutingService } from '../../../../../../base-components/webapp/core/RoutingService';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { Cell } from '../../../../../model/Cell';
import { Column } from '../../../../../model/Column';
import { TableEvent } from '../../../../../model/TableEvent';
import { TableEventData } from '../../../../../model/TableEventData';
import { TableCSSHandlerRegistry } from '../../../../core/css-handler/TableCSSHandlerRegistry';
import { ComponentState } from './ComponentState';
import { LabelService } from '../../../../../../base-components/webapp/core/LabelService';
import { ServiceRegistry } from '../../../../../../base-components/webapp/core/ServiceRegistry';
import { IKIXObjectService } from '../../../../../../base-components/webapp/core/IKIXObjectService';
import { KIXObjectProperty } from '../../../../../../../model/kix/KIXObjectProperty';

class Component extends AbstractMarkoComponent<ComponentState> {

    private observer: IntersectionObserver;

    private selected: boolean = false;

    private bindingIds: string[] = [];

    public onCreate(input: any): void {
        super.onCreate(input, 'kix-table/table-body/table-row');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (this.bindingIds?.length) {
            this.state.row?.removeBindings(this.bindingIds);
        }

        this.state.row = input.row;

        if (this.state.row) {

            this.bindingIds = [];
            this.bindingIds.push(
                this.state.row.addBinding('canBeSelected', (selectable: boolean) => this.state.selectable = selectable)
            );
            this.selected = this.state.row.isSelected();
            this.state.selectable = this.state.row.isSelectable();
            this.state.open = this.state.row.isExpanded();
            this.state.children = this.state.row.getChildren();
            this.setRowClasses();
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        await this.setTitle();

        if (this.state.row) {
            super.registerEventSubscriber(
                function (data: TableEventData, eventId: string, subscriberId?: string): void {
                    if (data?.tableId !== this.state.row.getTable().getTableId()) return;

                    if (
                        eventId === TableEvent.ROW_SELECTION_CHANGED &&
                        data?.rowId === this.state.row.getRowId()
                    ) {
                        this.selected = this.state.row.isSelected();
                        return;
                    }

                    if (data?.rowId === this.state.row.getRowId()) {
                        if (eventId === TableEvent.ROW_TOGGLED) {
                            this.state.open = this.state.row.isExpanded();
                        }
                        if (
                            eventId === TableEvent.ROW_VALUE_STATE_CHANGED
                            || eventId === TableEvent.ROW_VALUE_CHANGED
                        ) {
                            this.setRowClasses();
                        }

                        (this as any).setStateDirty();
                    }

                    if (eventId === TableEvent.TOGGLE_ROWS) {
                        this.state.open = data.openRows;
                        this.state.row.expand(data.openRows);
                        this.setRowClasses();
                    }
                },
                [
                    TableEvent.ROW_TOGGLED,
                    TableEvent.ROW_VALUE_STATE_CHANGED,
                    TableEvent.ROW_VALUE_CHANGED,
                    TableEvent.TOGGLE_ROWS,
                    TableEvent.ROW_SELECTION_CHANGED
                ]
            );

            this.prepareObserver();
            this.setRoutingConfiguration();
            this.state.hasLink = this.state.routingConfiguration ? true : false;
        }

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Toggle row', 'Translatable#Open with Enter'
        ]);
    }

    public onDestroy(): void {
        super.onDestroy();

        if (this.bindingIds?.length) {
            this.state.row.removeBindings(this.bindingIds);
        }

        if (this.observer) {
            this.observer.disconnect();
        }
    }

    private prepareObserver(): void {
        if (!this.state.show && this.supportsIntersectionObserver()) {
            const row = (this as any).getEl();
            if (row) {
                if (this.observer) {
                    this.observer.disconnect();
                }
                this.observer = new IntersectionObserver(
                    this.intersectionCallback.bind(this), { threshold: 0.1 }
                );
                this.observer.observe(row);
            }
        } else {
            this.state.show = true;
        }
    }

    private supportsIntersectionObserver(): boolean {
        return 'IntersectionObserver' in global
            && 'IntersectionObserverEntry' in global
            && 'intersectionRatio' in IntersectionObserverEntry.prototype;
    }

    private intersectionCallback(entries, observer): void {
        entries.forEach((entry) => {
            if (entry.isIntersecting && entry.intersectionRatio > 0) {
                this.state.show = true;
                this.observer.disconnect();
            }
        });
    }

    public toggleRow(event: any): void {
        if (event.button === 0 || event.key === 'Enter') {
            event.stopPropagation();
            event.preventDefault();
            this.state.row.expand(!this.state.open);
            this.setRowClasses();
        }
    }

    public changeSelect(selected: boolean, event: any): void {
        this.selected = selected;
    }

    public getSelected(): boolean {
        return this.selected;
    }

    public getColumns(): Column[] {
        return this.state.row ? this.state.row.getTable().getColumns() : [];
    }

    public getCell(columnId: string): Cell {
        return this.state.row.getCell(columnId);
    }

    public getFullColumnCount(isCheckable: boolean, isToggleable: boolean): number {
        let columnLength = this.getColumns().length + 1;
        if (isCheckable) {
            columnLength++;
        }
        if (isToggleable) {
            columnLength++;
        }
        return columnLength;
    }

    public firstColumnIsFixed(): boolean {
        return this.state.row.getTable().getTableConfiguration().fixedFirstColumn;
    }

    private async setRowClasses(): Promise<void> {
        const object = this.state.row.getRowObject().getObject();
        let stateClass: string[] = [];

        if (this.state.open) {
            stateClass.push('opened');
        }

        if (this.firstColumnIsFixed()) {
            stateClass.push('fist-column-fixed');
        }

        if (object) {
            const objectType = this.state.row.getTable().getObjectType();
            const cssHandler = TableCSSHandlerRegistry.getObjectCSSHandler(objectType);
            if (cssHandler) {
                for (const handler of cssHandler) {
                    const classes = await handler.getRowCSSClasses(object);
                    classes.forEach((c: string) => stateClass.push(c));
                }
            }

            const commonHandler = TableCSSHandlerRegistry.getCommonCSSHandler();
            for (const h of commonHandler) {
                const rowClasses = await h.getRowCSSClasses(object);
                stateClass = [...stateClass, ...rowClasses];
            }
        }

        this.state.rowClasses = stateClass;
    }

    private async setTitle(): Promise<void> {
        let objectText = '';
        const object = await this.state.row.getRowObject().getObject();
        if (object) {
            try {
                objectText = await LabelService.getInstance().getObjectText(object);
            } catch { }
        }
        if (objectText) {
            this.state.title = objectText;
        }
    }

    private setRoutingConfiguration(): void {
        const config = this.state.row.getTable().getTableConfiguration();
        const object = this.state.row?.getRowObject()?.getObject();

        if (config.routingConfiguration) {
            this.state.routingConfiguration = config.routingConfiguration;
        } else if (object?.KIXObjectType) {
            const service = ServiceRegistry.getServiceInstance<IKIXObjectService>(object.KIXObjectType);
            if (service) {
                this.state.routingConfiguration = service.getObjectRoutingConfiguration(object);
            }
        }
    }

    private hasActiveTextSelection(): boolean {
        const getSel = (global as any).getSelection || (typeof window !== 'undefined' ? window.getSelection : undefined);
        const sel = typeof getSel === 'function' ? getSel.call(global) : undefined;
        return !!(sel && typeof sel.toString === 'function' && sel.toString().length > 0);
    }

    private shouldRouteToObject(event: any): boolean {
        return event && (event.button === 0 || event.key === 'Enter') && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    }

    private isInteractiveTarget(el?: HTMLElement | null): boolean {
        if (!el) return false;
        const selectors = [
            'td a', 'td button', 'td [role="button"]', 'td input', 'td textarea', 'td select',
            'td [contenteditable="true"]', 'td.no-row-route', 'td.toggle'
        ];
        return !!el.closest(selectors.join(','));
    }

    private shouldOpenObjectInNewTab(event: MouseEvent): boolean {
        return event && event.button === 1 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    }

    private async openNewTab(routingConfiguration, objectId): Promise<void> {
        const url = await ContextService.getInstance().getURI(
            routingConfiguration?.contextId, objectId,
            routingConfiguration?.params
        );

        window.open(url, '_blank');
    }

    public rowClicked(event: any): void {
        if (this.hasActiveTextSelection()) {
            return;
        }
        if (!this.shouldRouteToObject(event) && !this.shouldOpenObjectInNewTab(event)) {
            return;
        }

        const target = event?.target as HTMLElement;
        if (this.isInteractiveTarget(target)) {
            return;
        }

        const config = this.state.row.getTable().getTableConfiguration();
        if (!config?.routingConfiguration && config?.toggle) {
            this.toggleRow(event);
        }

        const object = this.state.row?.getRowObject()?.getObject();
        if (this.state.routingConfiguration) {
            const objectId = RoutingService.getObjectId(object, this.state.routingConfiguration);
            if (this.shouldRouteToObject(event)) {
                RoutingService.getInstance().routeTo(this.state.routingConfiguration, objectId);
            } else if (this.shouldOpenObjectInNewTab(event)) {
                this.openNewTab(this.state.routingConfiguration, objectId);
            }
        }

        EventService.getInstance().publish(
            TableEvent.ROW_CLICKED,
            new TableEventData(
                this.state.row.getTable().getTableId(), this.state.row.getRowId(), null, this.state.row.getTable()
            )
        );
    }

    public shouldConsiderLevel(index): boolean {
        const fistColumnId = this.getColumns()[0].getColumnId();
        return fistColumnId !== KIXObjectProperty.OBJECT_ID && index === 0 ||
            fistColumnId === KIXObjectProperty.OBJECT_ID && index === 1;
    }
}

module.exports = Component;