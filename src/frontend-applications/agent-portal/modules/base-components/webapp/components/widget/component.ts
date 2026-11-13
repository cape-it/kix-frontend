/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { WidgetType } from '../../../../../model/configuration/WidgetType';
import { IdService } from '../../../../../model/IdService';
import { WidgetService } from '../../../../../modules/base-components/webapp/core/WidgetService';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { ActionFactory } from '../../core/ActionFactory';
import { BrowserUtil } from '../../core/BrowserUtil';
import { ClientStorageService } from '../../core/ClientStorageService';
import { IAction } from '../../core/IAction';
import { PlaceholderService } from '../../core/PlaceholderService';
import { TabContainerEvent } from '../../core/TabContainerEvent';
import { TabContainerEventData } from '../../core/TabContainerEventData';
import { ComponentState } from './ComponentState';

class WidgetComponent extends AbstractMarkoComponent<ComponentState> {

    private clearMinimizedStateOnDestroy: boolean;
    private additionalActions: IAction[];
    private canChangeMinimize: boolean;
    private startAsMinimized: boolean;
    private minimizeInstanceId: string;
    private replaceTitlePlaceholders: boolean;

    public onCreate(input: any): void {
        super.onCreate(input, 'widget');
        this.state = new ComponentState();
        this.clearMinimizedStateOnDestroy = input.clearMinimizedStateOnDestroy || false;
        this.additionalActions = [];
        this.canChangeMinimize = true;
        this.startAsMinimized = input.startAsMinimized || false;
    }

    public onInput(input: any): void {
        super.onInput(input);

        this.startAsMinimized = input.startAsMinimized;

        this.state.instanceId = input.instanceId ? input.instanceId : IdService.generateDateBasedId();
        this.minimizeInstanceId = `${input.minimizeInstanceId || this.state.instanceId}-minimized`;

        this.state.widgetConfiguration = input.configuration;

        this.state.minimizable = typeof input.minimizable !== 'undefined'
            ? input.minimizable
            : this.state.minimizable;

        this.state.closable = typeof input.closable !== 'undefined' ? input.closable : false;
        this.state.contextType = input.contextType;

        this.replaceTitlePlaceholders = typeof input.replaceTitlePlaceholders !== 'undefined'
            ? input.replaceTitlePlaceholders
            : true;

        if (input.title) {
            this.setTitle(input.title);
        }

        this.prepareActions(input?.actions);
    }

    private async setTitle(title: string): Promise<void> {
        const hasPlaceholders = PlaceholderService.getInstance().extractPlaceholders(title);
        if (this.replaceTitlePlaceholders && hasPlaceholders?.length) {
            const object = await this.context?.getObject();
            const translatedTitle = await TranslationService.translate(title);
            const titleWithPlaceholder = await PlaceholderService.getInstance().replacePlaceholders(
                translatedTitle, object
            );
            this.state.title = titleWithPlaceholder;
        } else {
            this.state.title = await TranslationService.translate(title);
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        if (this.context) {
            this.state.widgetType = this.context.widgetService.getWidgetType(this.state.instanceId, this.context);
        }
        else {
            this.state.widgetType = WidgetService.getInstance().getWidgetType(this.state.instanceId, this.context);
        }

        if (!this.state.widgetConfiguration) {
            const config = await this.context?.getWidgetConfiguration(this.state.instanceId);
            this.state.widgetConfiguration = config;
        }

        if (this.state.widgetConfiguration) {
            this.state.minimized = this.state.widgetConfiguration?.minimized;
        }

        const storedMinimized = ClientStorageService.getOption(this.minimizeInstanceId);
        if (typeof storedMinimized !== 'undefined' && storedMinimized !== null) {
            this.state.minimized = BrowserUtil.isBooleanTrue(storedMinimized);
        }
        if (this.state.minimized) {
            (this as any).emit('minimizedChanged', this.state.minimized);
        }
        this.additionalActions = await ActionFactory.getInstance().getActionsForWidget(
            this.state.widgetConfiguration?.widgetId, this.contextInstanceId
        );
        this.prepareActions(this.state.actions);

        super.registerEventSubscriber(
            async function (data: TabContainerEventData, eventId: string): Promise<void> {
                if (data.tabId === this.state.instanceId) {
                    this.setTitle(data.title);
                }
            },
            [TabContainerEvent.CHANGE_TITLE]
        );
        if (this.startAsMinimized && !this.state.minimized) {
            await this.minimizeWidget(true, null);
            this.setWidgetClasses(['minimized']);
        }

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Expand widget', 'Translatable#Collapse widget', 'Translatable#Close widget'
        ]);
        this.setHeadingLevel();
    }

    public onDestroy(): void {
        super.onDestroy();
        if (this.clearMinimizedStateOnDestroy) {
            ClientStorageService.deleteState(this.minimizeInstanceId);
        }
    }

    public minimizeWidgetForce(event): void {
        this.minimizeWidget(true, event);
        // prevent state switch back when click event reaches parent element
        this.canChangeMinimize = false;
    }

    public async minimizeWidget(force: boolean = false, event: any): Promise<void> {
        if (!this.canChangeMinimize) {
            this.canChangeMinimize = true;
            if (!force) {
                return;
            }
        }
        if (event) {
            // DO NOT stop propagation => e.g. needed to close open action lists
            // event.stopPropagation();
            event.preventDefault();
        }

        if (this.state.minimizable && (!await BrowserUtil.isTextSelected() || !event)) {
            if (
                force
                || (
                    (event?.target.tagName === 'DIV'
                        || event.target.tagName === 'SPAN'
                        || event.target.tagName === 'UL')
                    && (event?.target.classList.contains('widget-header')
                        || event.target.classList.contains('header-left')
                        || event.target.classList.contains('header-right')
                        || event.target.classList.contains('tab-list')
                        || event.target.classList.contains('action-list-wrapper')
                        || event.target.classList.contains('action-list'))
                )
            ) {
                this.state.minimized = !this.state.minimized;
                (this as any).emit('minimizedChanged', this.state.minimized);
            }

            if (!this.state.minimized) {
                setTimeout(() => {
                    const element = (this as any).getEl('widget-content');
                    if (element) {
                        BrowserUtil.scrollIntoViewIfNeeded(element);
                    }
                }, 100);
            }

            ClientStorageService.setOption(this.minimizeInstanceId, this.state.minimized.toString());
        }
    }

    public doNotChangeMinimize(): void {
        this.canChangeMinimize = false;
    }

    public setMinizedState(state: boolean = false): void {
        if (this.state.minimized !== state) {
            this.minimizeWidget(true, null);
        }
    }

    public getWidgetClasses(): string[] {
        const classes = [];

        if (this.state.minimized) {
            classes.push('minimized');
        }

        classes.push(this.getWidgetTypeClass(this.state.widgetType));

        if (this.context) {
            classes.push(...this.context.widgetService.getWidgetClasses(this.state.instanceId));
        }
        else {
            classes.push(...WidgetService.getInstance().getWidgetClasses(this.state.instanceId));
        }

        return classes;
    }

    private setWidgetClasses(additionalClasses: string[] = []): void {
        const widgetDiv = (this as any).getEl('widget-' + this.state.instanceId + this.state.componentId);
        const classes = [...this.getWidgetClasses(), ...additionalClasses];
        if (classes?.length) {
            widgetDiv.classList = [...new Set(classes)].join(' ');
        }
    }

    private getWidgetTypeClass(type: WidgetType): string {
        let typeClass: string;

        switch (type) {
            case WidgetType.DIALOG:
                typeClass = 'dialog-widget';
                break;
            case WidgetType.SIDEBAR:
                typeClass = 'sidebar-widget';
                break;
            case WidgetType.LANE:
                typeClass = 'lane-widget';
                break;
            case WidgetType.GROUP:
                typeClass = 'group-widget';
                break;
            case WidgetType.OVERLAY:
                typeClass = 'overlay-widget';
                break;
            default:
                typeClass = 'content-widget';
        }

        return typeClass;
    }

    // TODO: ggf. wieder entfernen, wenn Unterscheidung nur noch CSS betrifft (contentActions)
    public isContentWidget(): boolean {
        return this.state.widgetType === WidgetType.CONTENT;
    }

    public isLaneWidget(): boolean {
        return this.state.widgetType === WidgetType.LANE;
    }

    public closeClicked(event: UIEvent): void {
        (this as any).emit('closeWidget', event);
    }

    public headerMousedown(force: boolean = false, event: any): void {
        if (
            force
            || (
                (event.target.tagName === 'DIV'
                    || event.target.tagName === 'SPAN'
                    || event.target.tagName === 'UL')
                && (event.target.classList.contains('widget-header')
                    || event.target.classList.contains('header-left')
                    || event.target.classList.contains('header-right')
                    || event.target.classList.contains('tab-list'))
            )
        ) {
            (this as any).emit('headerMousedown', event);
        }
    }

    public getWidgetTypeActionDisplaySetting(): boolean {
        return (!(this.state.widgetType === WidgetType.SIDEBAR
            || this.state.widgetType === WidgetType.OVERLAY));
    }

    public isSidebarWidget(): boolean {
        return this.state.widgetType === WidgetType.SIDEBAR;
    }

    public keepHeaderFilterFocus(event: KeyboardEvent): void {
        const target = event.target as HTMLElement;

        if (
            event.key !== 'Enter'
            || target?.tagName !== 'INPUT'
        ) {
            return;
        }

        const widgetId =
            'widget-' + this.state.instanceId + this.state.componentId;

        const restoreFocus = (): void => {
            const widget = document.getElementById(widgetId);
            const input = widget?.querySelector(
                '.widget-filter input'
            ) as HTMLInputElement;

            const activeElement = document.activeElement;

            if (
                input
                && (
                    activeElement === document.body
                    || activeElement === document.documentElement
                    || !activeElement?.isConnected
                    || activeElement === input
                )
            ) {
                input.focus();
            }
        };

        [0, 100, 300, 600].forEach((delay) => {
            window.setTimeout(restoreFocus, delay);
        });
    }

    private prepareActions(actions: IAction[] = []): void {
        this.state.actions = [...actions, ...this.additionalActions || []];
    }

    private setHeadingLevel(): void {
        const widget = document.getElementById('widget-' + this.state.instanceId + this.state.componentId);
        const widgetContent = widget?.closest('.widget-content');
        if (widgetContent) {
            const parentWidget = widgetContent.parentElement.querySelector('h2, h3');
            const headingLevel = parentWidget?.tagName;
            if (headingLevel === 'H2') {
                this.state.headingLevel = 'h3';
            }
        }
    }
}

module.exports = WidgetComponent;
