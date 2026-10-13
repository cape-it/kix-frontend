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

    public onCreate(input: any): void {
        super.onCreate(input, `sidebar/context-sidebar-${input.isLeft ? 'left' : 'right'}`);
        this.state = new ComponentState();
        this.state.isLeft = Boolean(input?.isLeft);
        this.sidebarContextInstanceId = input?.contextInstanceId;
        this.boundResizeHandler = this.resizeHandling.bind(this);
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

    private resizeHandling(): void {
        this.state.isMobile = Boolean(window.innerWidth <= KIXStyle.MOBILE_BREAKPOINT);
        this.state.isSmall = this.state.isLeft
            ? Boolean(window.innerWidth <= 1300)
            : Boolean(window.innerWidth <= 1600);

        this.syncLocalSidebarState();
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

    public onDestroy(): void {
        super.onDestroy();

        if (this.sidebarRetryTimeout) {
            window.clearTimeout(this.sidebarRetryTimeout);
            this.sidebarRetryTimeout = null;
        }

        window.removeEventListener('resize', this.boundResizeHandler, false);
    }

    private async prepareSidebars(): Promise<void> {
        const previousSidebars = this.state.sidebars;

        this.state.sidebars = [];

        const sidebars = this.state.isLeft
            ? await this.context?.getSidebarsLeft()
            : await this.context?.getSidebarsRight();

        if (Array.isArray(sidebars)) {
            for (const cw of sidebars) {
                const template = await this.getSidebarTemplate(cw.instanceId);
                if (!this.state.sidebars.some((s) => s[0] === cw.instanceId)) {
                    this.state.sidebars.push(
                        [cw.instanceId, template, IdService.generateDateBasedId(cw.instanceId)]
                    );
                }
            }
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
        this.state.showSidebarArea = !this.state.showSidebarArea;
        this.context?.toggleSidebar(this.state.showSidebarArea, this.state.isLeft, !this.state.isMobile);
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

    public onInput(input: any): void {
        super.onInput(input);
        this.state.isLeft = Boolean(input?.isLeft);
        this.sidebarContextInstanceId = input?.contextInstanceId;
    }
}

module.exports = Component;
