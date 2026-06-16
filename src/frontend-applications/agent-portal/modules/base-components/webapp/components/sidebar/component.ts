/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { AbstractMarkoComponent } from '../../core/AbstractMarkoComponent';
import { ApplicationEvent } from '../../core/ApplicationEvent';
import { ContextEvents } from '../../core/ContextEvents';
import { ContextService } from '../../core/ContextService';
import { KIXModulesService } from '../../core/KIXModulesService';
import { ComponentState } from './ComponentState';

class Component extends AbstractMarkoComponent<ComponentState> {

    private isLeft: boolean;
    private hasSidebars: boolean;

    public onCreate(input: any): void {
        super.onCreate(input, 'sidebar');
        this.state = new ComponentState();
        this.isLeft = Boolean(input?.isLeft);
        this.hasSidebars = false;
        this.state.showSidebarArea = false;
        this.state.contextList = [];
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.isLeft = Boolean(input?.isLeft);
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        await this.syncActiveSidebarState();

        super.registerEventSubscriber(
            async function (data: any, eventId: string): Promise<void> {
                if (eventId === ContextEvents.CONTEXT_REMOVED) {
                    const index = this.state.contextList.findIndex((c) => c.instanceId === data?.instanceId);
                    if (index !== -1) {
                        this.state.contextList.splice(index, 1);
                    }
                    await this.syncActiveSidebarState();
                } else if (eventId === ContextEvents.CONTEXT_CHANGED) {
                    if (data?.instanceId && !this.state.contextList.some((c) => c.instanceId === data.instanceId)) {
                        this.state.contextList.push(data);
                    }
                    await this.syncActiveSidebarState();
                } else if (eventId === ApplicationEvent.REFRESH_CONTENT) {
                    this.state.reloadSidebarId = data;
                    await this.syncActiveSidebarState();

                    setTimeout(() => {
                        this.state.reloadSidebarId = null;
                        (this as any).setStateDirty('reloadSidebarId');
                    }, 25);
                }

                (this as any).setStateDirty('contextList');
                (this as any).setStateDirty('showSidebarArea');
            },
            [
                ApplicationEvent.REFRESH_CONTENT,
                ContextEvents.CONTEXT_CHANGED,
                ContextEvents.CONTEXT_REMOVED
            ]
        );

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Left Sidebar', 'Translatable#Right Sidebar'
        ]);
    }

    private async syncActiveSidebarState(): Promise<void> {
        const activeContext = ContextService.getInstance().getActiveContext();

        if (!activeContext) {
            this.hasSidebars = false;
            this.state.showSidebarArea = false;
            return;
        }

        if (!this.state.contextList.some((c) => c.instanceId === activeContext.instanceId)) {
            this.state.contextList.push(activeContext);
        }

        const sidebars = this.isLeft
            ? await activeContext.getSidebarsLeft() || []
            : await activeContext.getSidebarsRight() || [];

        this.hasSidebars = Array.isArray(sidebars) && sidebars.length > 0;
        this.state.showSidebarArea = this.hasSidebars
            ? Boolean(activeContext.isSidebarOpen(this.isLeft))
            : false;
    }

    public sidebarToggled(data: { contextInstanceId: string; showSidebarArea: boolean }): void {
        const activeContext = ContextService.getInstance().getActiveContext();

        if (!activeContext || !data) {
            return;
        }

        if (activeContext.instanceId !== data.contextInstanceId) {
            return;
        }

        this.state.showSidebarArea = Boolean(data.showSidebarArea);
        (this as any).setStateDirty('showSidebarArea');
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public isActiveContext(instanceId: string): boolean {
        const activeContext = ContextService.getInstance().getActiveContext();
        return activeContext?.instanceId === instanceId && this.hasSidebars;
    }

    public getSidebarTemplate(): any {
        return KIXModulesService.getComponentTemplate('context-sidebar');
    }
}

module.exports = Component;