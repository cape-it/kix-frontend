/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { Context } from '../../../../../../model/Context';
import { ContextType } from '../../../../../../model/ContextType';
import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ApplicationEvent } from '../../../../../base-components/webapp/core/ApplicationEvent';
import { BrowserUtil } from '../../../../../base-components/webapp/core/BrowserUtil';
import { ContextEvent } from '../../../../../base-components/webapp/core/ContextEvent';
import { ContextEvents } from '../../../../../base-components/webapp/core/ContextEvents';
import { ContextService } from '../../../../../base-components/webapp/core/ContextService';
import { EventService } from '../../../../../base-components/webapp/core/EventService';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { MobileShowEvent } from '../../../../model/MobileShowEvent';
import { ComponentState } from './ComponentState';
import { ContextTab } from './ContextTab';

class Component extends AbstractMarkoComponent<ComponentState> {

    private pendingScrollId: string | null = null;

    public onCreate(input: any): void {
        super.onCreate(input, 'tabbar');
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.initContextEventListener();
        await this.addContextTabs();

        const ctx = ContextService.getInstance().getActiveContext();
        if (ctx?.instanceId) {
            this.pendingScrollId = ctx.instanceId;
            requestAnimationFrame(() => this.scrollIntoView(ctx.instanceId));
        }

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Scroll tabs to the left', 'Translatable#Scroll tabs to the right', 'Translatable#Close all open tabs', 'Translatable#Tab bar'
        ]);
    }

    public onUpdate(): void {
        super.onUpdate();
        if (this.pendingScrollId) {
            const id = this.pendingScrollId;
            this.pendingScrollId = null;
            requestAnimationFrame(() => this.scrollIntoView(id));
        }
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    private async addContextTabs(): Promise<void> {
        const contexts = ContextService.getInstance().getContextInstances();
        for (const c of contexts) {
            await this.addEntry(c);
        }
    }

    private initContextEventListener(): void {
        super.registerEventSubscriber(
            async function (data: any, eventId: string): Promise<void> {
                if (eventId === ContextEvents.CONTEXT_CHANGED || eventId === ContextEvents.CONTEXT_CREATED) {
                    await this.addEntry(data, true);
                } else if (eventId === ContextEvents.CONTEXT_REMOVED) {
                    this.removeEntry(data.instanceId);
                } else if (eventId === ContextEvents.CONTEXT_UPDATE_REQUIRED) {
                    this.setRefreshState(data.instanceId);
                } else if (
                    eventId === ContextEvents.CONTEXT_ICON_CHANGED
                    || eventId === ContextEvents.CONTEXT_DISPLAY_TEXT_CHANGED
                    || eventId === ContextEvents.CONTEXT_PARAMETER_CHANGED
                ) {
                    const tab = this.state.contextTabs.find((t) => t.contextInstanceId === data.instanceId);
                    if (tab) {
                        tab.icon = data.getIcon();
                        tab.displayText = await data.getDisplayText();
                    }
                    (this as any).setStateDirty('contextTabs');
                } else if (eventId === ContextEvents.CONTEXT_REORDERED) {
                    this.state.contextTabs = [];
                    this.addContextTabs();
                } else if (eventId === ContextEvent.DISPLAY_VALUE_UPDATED) {
                    const tab = this.state.contextTabs.find((t) => t.contextInstanceId === data.instanceId);
                    const context = ContextService.getInstance().getContext(data.instanceId);
                    tab.displayText = await context.getDisplayText();
                    (this as any).setStateDirty('contextTabs');
                } else if (eventId === ApplicationEvent.REFRESH_CONTENT) {
                    const tab = this.state.contextTabs?.find((t) => t.contextInstanceId === data);
                    if (tab) {
                        tab.refresh = false;
                        (this as any).setStateDirty('contextTabs');
                    }
                } else if (eventId === ApplicationEvent.REFRESH_CONTENT_FINISHED) {
                    this.state.blocked = false;
                }
            },
            [
                ContextEvents.CONTEXT_CREATED,
                ContextEvents.CONTEXT_REMOVED,
                ContextEvents.CONTEXT_UPDATE_REQUIRED,
                ContextEvents.CONTEXT_CHANGED,
                ContextEvents.CONTEXT_ICON_CHANGED,
                ContextEvents.CONTEXT_DISPLAY_TEXT_CHANGED,
                ContextEvents.CONTEXT_REORDERED,
                ContextEvents.CONTEXT_PARAMETER_CHANGED,
                ContextEvent.DISPLAY_VALUE_UPDATED,
                ApplicationEvent.REFRESH_CONTENT,
                ApplicationEvent.REFRESH_CONTENT_FINISHED
            ]
        );
    }

    private toggleActiveEntry(): void {
        const context = ContextService.getInstance().getActiveContext();
        const activeId = context?.instanceId;

        this.state.contextTabs.forEach((e) => e.active = activeId === e.contextInstanceId);
        this.state.contextTabs = [...this.state.contextTabs];
        this.pendingScrollId = activeId || null;
    }

    private async addEntry(context: Context, setActive: boolean = false): Promise<void> {
        // make sure it is really a context
        if (context?.contextId) {

            const hasTab = this.state.contextTabs.some((e) => e.contextInstanceId === context.instanceId);

            if (!hasTab) {
                const tab = new ContextTab(
                    null, null, context.instanceId, context.getObjectId(), context.descriptor
                );

                const index = ContextService.getInstance().getContextInstances().findIndex(
                    (c) => c.instanceId === tab.contextInstanceId
                );
                this.state.contextTabs.splice(index, 0, tab);

                tab.icon = context.getIcon();
                tab.displayText = await context.getDisplayText();

                tab.isDialog = context.descriptor?.contextType === ContextType.DIALOG;
                tab.active = ContextService.getInstance().getActiveContext()?.instanceId === context.instanceId;
                tab.pinned = await ContextService.getInstance().isContextStored(context.instanceId);

                (this as any).setStateDirty('contextTabs');
            }

            if (setActive) {
                this.toggleActiveEntry();
            }
        }
    }

    public async tabClicked(tab: ContextTab, event: any): Promise<void> {
        if (!tab.active && !this.state.blocked) {
            await ContextService.getInstance().setContextByInstanceId(tab.contextInstanceId);
        }
    }

    public async refreshTab(tab: ContextTab, event: any): Promise<void> {
        if (!this.state.blocked) {
            await this.tabClicked(tab, event);
            tab.refresh = false;
            setTimeout(() => {
                EventService.getInstance().publish(ApplicationEvent.REFRESH_CONTENT, tab.contextInstanceId);
            }, 500);
        }
    }

    public async closeTabWithMMB(tab: ContextTab, event: any): Promise<void> {
        if (event.button !== 1) return;
        await this.closeTab(tab, event);
    }

    public async closeTab(tab: ContextTab, event: any): Promise<void> {
        event.stopPropagation();
        event.preventDefault();

        this.state.blocked = true;

        const context = ContextService.getInstance().getActiveContext();

        const switchToTarget = context?.instanceId === tab.contextInstanceId;
        const removed = await ContextService.getInstance().removeContext(
            tab.contextInstanceId, null, null, switchToTarget, false
        );
        this.state.blocked = false;
        if (removed) {
            this.removeEntry(tab.contextInstanceId);
        }
    }

    public async closeAllTabs(event: any): Promise<void> {
        if (event?.key && event?.key !== 'Enter') {
            return;
        }
        event.stopPropagation();
        event.preventDefault();

        EventService.getInstance().publish(MobileShowEvent.CLOSE_ALL_TABS_MOBILE);

        this.state.blocked = true;

        let question = 'Translatable#All open tabs will be closed. Continue?';

        // check for open dialogs
        if (this.state.contextTabs.find((tab) => tab.isDialog)) {
            question = 'Translatable#There are open dialogs. Any data you may have entered will be lost. Continue?';
        }

        const confirmed = await new Promise(async (resolve, reject) => {
            BrowserUtil.openConfirmOverlay(
                'Translatable#Close all open tabs',
                question,
                () => resolve(true),
                () => resolve(false),
                ['Translatable#Yes', 'Translatable#No'],
                false
            );
        });

        if (confirmed) {
            await ContextService.getInstance().removeAllContexts(true);
        }

        this.state.blocked = false;
    }

    private removeEntry(contextInstanceId: string): void {
        const index = this.state.contextTabs.findIndex((e) => e.contextInstanceId === contextInstanceId);
        if (index !== -1) {
            this.state.contextTabs.splice(index, 1);
            (this as any).setStateDirty('contextTabs');
        }
    }

    private setRefreshState(contextInstanceId: string): void {
        this.state.contextTabs.forEach((e) => {
            if (e.contextInstanceId === contextInstanceId) {
                e.refresh = true;
            }
        });
        (this as any).setStateDirty('contextTabs');
    }

    public async tabDblClicked(tab: ContextTab): Promise<void> {
        if (!this.state.blocked) {
            this.state.blocked = true;
            const success = await ContextService.getInstance().updateStorage(tab.contextInstanceId, tab.pinned);
            if (success) {
                tab.pinned = !tab.pinned;
            }
            (this as any).setStateDirty('contextTabs');
            this.state.blocked = false;
        }
    }

    public scrollTabs(left: boolean, event: any): void {
        if (event?.key && event?.key !== 'Enter') {
            return;
        }
        const element: HTMLElement = (this as any).getEl('tabbar-tab-content');
        if (element) {
            if (left) {
                element.scrollLeft -= 300;
            }
            else {
                element.scrollLeft += 300;
            }
        }
    }

    private scrollIntoView(instanceId: string | null): void {
        if (!instanceId) return;

        const tabContent = (this as any).getEl('tabbar-tab-content') as HTMLElement;
        if (!tabContent) return;

        const tabElement = tabContent.querySelector(`[data-instanceid="${instanceId}"]`) as HTMLElement | null;
        if (!tabElement) return;

        // No horizontal scrolling necessary if all tabs already fit into the visible area.
        if (tabContent.scrollWidth <= tabContent.clientWidth) return;

        // Current visible horizontal range of the tab container (scroll offset + viewport width).
        const viewLeft = tabContent.scrollLeft;
        const viewRight = viewLeft + tabContent.clientWidth;

        // Horizontal position and width of the tab inside the container.
        const left = tabElement.offsetLeft;
        const right = left + tabElement.offsetWidth;

        if (left < viewLeft) {
            // Tab starts left of the visible area:
            // scroll so that the left edge becomes visible with a small margin.
            // The "16" adds a bit of padding so the tab is not directly at the border.
            const target = Math.max(0, left - 16);
            tabContent.scrollTo({ left: target, behavior: 'auto' });
        } else if (right > viewRight) {
            // Tab extends beyond the right edge of the visible area:
            // scroll so that the right edge is visible, again leaving 16px padding.
            // The Math.min(...) ensures we don't scroll beyond the maximum range.
            const target = Math.min(
                right - tabContent.clientWidth + 16,
                tabContent.scrollWidth - tabContent.clientWidth
            );
            tabContent.scrollTo({ left: target, behavior: 'auto' });
        }
    }

    public drag(tab: ContextTab, event: any): void {
        event.dataTransfer.setData('text', tab.contextInstanceId);
    }

    public dragOver(tab: ContextTab, event: any): void {
        event.stopPropagation();
        event.preventDefault();
        this.state.dragOverInstanceId = tab.contextInstanceId;
    }

    public drop(tab: ContextTab, event: any): void {
        event.stopPropagation();
        event.preventDefault();
        const sourceInstanceId = event.dataTransfer.getData('text');
        ContextService.getInstance().reorderContext(sourceInstanceId, tab.contextInstanceId);
        this.state.dragOverInstanceId = null;
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

    public async tabByKey(tab: ContextTab, event: any): Promise<void> {
        if (event?.key === 'Enter') {
            if (event?.target?.classList.contains('refreshTab')) {
                await this.refreshTab(tab, event);
            }
            else if (event?.target?.classList.contains('closeTab')) {
                await this.closeTab(tab, event);
            }
            else {
                await this.tabClicked(tab, event);
            }
        }
        else if (event?.key === ' ') {
            await this.tabDblClicked(tab);
        }
    }
}

module.exports = Component;