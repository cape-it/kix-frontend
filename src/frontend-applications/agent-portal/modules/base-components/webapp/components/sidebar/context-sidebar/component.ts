/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { IdService } from '../../../../../../model/IdService';
import { KIXModulesService } from '../../../core/KIXModulesService';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { MobileShowEvent } from '../../../../../agent-portal/model/MobileShowEvent';
import { MobileShowEventData } from '../../../../../agent-portal/model/MobileShowEventData';
import { KIXStyle } from '../../../../model/KIXStyle';
import { AbstractMarkoComponent } from '../../../core/AbstractMarkoComponent';

class Component extends AbstractMarkoComponent<ComponentState> {

    private boundResizeHandler: () => void;
    private sidebarContextInstanceId: string;
    private sidebarRetryTimeout: number | null = null;
    private sidebarRetryCount = 0;
    private sidebarLoadGeneration = 0;
    private resizeDebounceTimeout: number | null = null;

    public onCreate(input: any): void {
        super.onCreate(input, `sidebar/context-sidebar-${input?.isLeft ? 'left' : 'right'}`);
        this.state = new ComponentState();
        this.state.isLeft = Boolean(input?.isLeft);
        this.sidebarContextInstanceId = typeof input?.contextInstanceId === 'string'
            ? input.contextInstanceId
            : '';
        this.boundResizeHandler = this.resizeHandling.bind(this);
        this.sidebarLoadGeneration = 0;
    }

    public onInput(input: any): void {
        super.onInput(input);
        const isLeft = Boolean(input?.isLeft);

        if (isLeft !== this.state.isLeft) {
            this.state.isLeft = isLeft;
            this.sidebarRetryCount = 0;
            this.prepareSidebars();
        }
        this.sidebarContextInstanceId = typeof input?.contextInstanceId === 'string'
            ? input.contextInstanceId
            : this.sidebarContextInstanceId;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        await this.prepareSidebars();

        this.state.translations = await TranslationService.createTranslationObject(
            ['Translatable#Close Sidebar', 'Translatable#Open Sidebar']
        );

        window.addEventListener('resize', this.boundResizeHandler, false);
        this.resizeHandling();

        super.registerEventSubscriber(
            function (data, eventId: MobileShowEvent | string): void {
                this.state.showMobile =
                    (this.state.isLeft && data === MobileShowEventData.SHOW_LEFT_SIDEBAR)
                    || (!this.state.isLeft && data === MobileShowEventData.SHOW_RIGHT_SIDEBAR);

                (this as any).setStateDirty('showMobile');
            },
            [MobileShowEvent.SHOW_MOBILE]
        );
    }

    public onDestroy(): void {
        super.onDestroy();
        this.sidebarLoadGeneration += 1; // neutralize running prepareSidebars-Runs

        if (this.sidebarRetryTimeout) {
            window.clearTimeout(this.sidebarRetryTimeout);
            this.sidebarRetryTimeout = null;
        }
        if (this.resizeDebounceTimeout) {
            window.clearTimeout(this.resizeDebounceTimeout);
            this.resizeDebounceTimeout = null;
        }
        window.removeEventListener('resize', this.boundResizeHandler, false);
    }

    private resizeHandling(): void {
        if (this.resizeDebounceTimeout) {
            window.clearTimeout(this.resizeDebounceTimeout);
        }
        this.resizeDebounceTimeout = window.setTimeout(() => {
            this.resizeDebounceTimeout = null;
            this.state.isMobile = Boolean(window.innerWidth <= KIXStyle.MOBILE_BREAKPOINT);
            this.state.isSmall = this.state.isLeft
                ? Boolean(window.innerWidth <= 1300)
                : Boolean(window.innerWidth <= 1600);
            this.syncLocalSidebarState();
        }, 100);
    }

    private syncLocalSidebarState(): void {
        if (!this.context) {
            return;
        }

        this.state.showSidebarArea = Boolean(this.context.isSidebarOpen(this.state.isLeft));
        (this as any).setStateDirty('showSidebarArea');

        if (!this.state.isLeft && this.state.showSidebarArea && !this.state.sidebars?.length) {
            this.scheduleRightSidebarRetry();
        }
    }

    private emitSidebarState(): void {
        (this as any).emit('sidebarToggled', {
            contextInstanceId: this.sidebarContextInstanceId,
            showSidebarArea: this.state.showSidebarArea
        });
    }

    // eslint-disable-next-line max-lines-per-function
    private async prepareSidebars(): Promise<void> {
        const generation = ++this.sidebarLoadGeneration;
        const previousSidebars = this.state.sidebars;

        this.state.sidebars = [];

        try {
            const sidebars = this.state.isLeft
                ? await this.context?.getSidebarsLeft().catch(() => [])
                : await this.context?.getSidebarsRight().catch(() => []);

            if (generation !== this.sidebarLoadGeneration || !this.context) {
                return; // component destroyed or new prepareSidebar-run
            }

            const seen = new Set<string>();
            if (Array.isArray(sidebars)) {
                for (const cw of sidebars) {
                    if (!cw?.instanceId || seen.has(cw.instanceId)) {
                        continue;
                    }
                    seen.add(cw.instanceId);

                    const config = await this.context.getWidgetConfiguration(cw.instanceId);
                    if (!config?.widgetId) {
                        console.warn(`[context-sidebar] No widget configuration for instance ${cw.instanceId}`);
                        continue;
                    }
                    const template = await KIXModulesService.getComponentTemplate(config.widgetId);
                    if (!template) {
                        console.warn(`[context-sidebar] No template for widget ${config.widgetId}`);
                        continue;
                    }
                    this.state.sidebars.push(
                        [cw.instanceId, template, IdService.generateDateBasedId(cw.instanceId)]
                    );
                }
            }
        } catch (error) {
            console.error('[context-sidebar] Failed to load sidebars', error);
            this.state.sidebars = [];
        }

        if (generation !== this.sidebarLoadGeneration) {
            return;
        }

        if (!this.state.isLeft && !this.state.sidebars.length && previousSidebars?.length) {
            this.state.sidebars = previousSidebars;
        }

        if (!this.state.isLeft && this.state.showSidebarArea && !this.state.sidebars.length) {
            this.scheduleRightSidebarRetry();
        }

        if (!this.state.isLeft && this.state.sidebars.length) {
            this.sidebarRetryCount = 0;
        }

        (this as any).setStateDirty('sidebars');
    }

    private scheduleRightSidebarRetry(): void {
        if (this.state.isLeft || this.sidebarRetryTimeout || this.sidebarRetryCount >= 5) {
            return;
        }

        this.sidebarRetryCount += 1;

        this.sidebarRetryTimeout = window.setTimeout(async () => {
            this.sidebarRetryTimeout = null;

            if (!this.state.isLeft && this.state.showSidebarArea && !this.state.sidebars?.length) {
                await this.prepareSidebars();
            }
        }, 250);
    }

    public toggleSidebarArea(): void {
        if (!this.context) {
            console.error('[context-sidebar] No context available, cannot toggle sidebar');
            return;
        }

        this.sidebarRetryCount = 0; // Fix: reset Retry-Budget on manual toggle

        this.state.showSidebarArea = !this.state.showSidebarArea;
        this.context.toggleSidebar(this.state.showSidebarArea, this.state.isLeft, !this.state.isSmall);
        this.emitSidebarState();
        (this as any).setStateDirty('showSidebarArea');

        this.restoreSidebarToggleFocus();

        if (!this.state.isLeft && this.state.showSidebarArea && !this.state.sidebars?.length) {
            this.scheduleRightSidebarRetry();
        }
    }

    private restoreSidebarToggleFocus(): void {
        const toggleButtonId = `${this.state.componentId}-togglesidebar`;

        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                document.getElementById(toggleButtonId)?.focus();
            });
        });
    }

    public async getSidebarTemplate(instanceId: string): Promise<any> {
        const config = await this.context?.getWidgetConfiguration(instanceId);
        return KIXModulesService.getComponentTemplate(config?.widgetId);
    }

}

module.exports = Component;
