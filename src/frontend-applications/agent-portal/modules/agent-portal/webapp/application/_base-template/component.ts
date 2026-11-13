/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* eslint-disable max-lines-per-function */

import { ComponentState } from './ComponentState';
import { ApplicationEvent } from '../../../../../modules/base-components/webapp/core/ApplicationEvent';
import { RoutingService } from '../../../../../modules/base-components/webapp/core/RoutingService';
import { ContextService } from '../../../../../modules/base-components/webapp/core/ContextService';
import { ClientStorageService } from '../../../../base-components/webapp/core/ClientStorageService';
import { IKIXModuleExtension } from '../../../../../model/IKIXModuleExtension';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { AgentPortalService } from '../../core/AgentPortalService';
import { KIXModulesService } from '../../../../base-components/webapp/core/KIXModulesService';
import { ContextType } from '../../../../../model/ContextType';
import { Context } from 'mocha';
import { MobileShowEvent } from '../../../model/MobileShowEvent';
import { MobileShowEventData } from '../../../model/MobileShowEventData';
import { KIXStyle } from '../../../../base-components/model/KIXStyle';
import { TranslationRepository } from '../../../../translation/webapp/core/TranslationRepository';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';

class Component extends AbstractMarkoComponent<ComponentState> {

    private modules: IKIXModuleExtension[];
    private focusListener: EventListener;
    private focusTimeout: ReturnType<typeof setTimeout>;

    public onCreate(input: any): void {
        super.onCreate(input, 'BASE-TEMPLATE');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        ClientStorageService.setApplicationData(input);
        this.modules = input.modules;
    }

    public async onMount(): Promise<void> {
        console.groupCollapsed('Mount Base Template');
        await super.onMount();
        const start = Date.now();

        await TranslationRepository.getInstance().initDatabase();

        this.state.loading = true;
        this.state.loadingHint = 'Loading';

        await AgentPortalService.initApplication(this.modules);

        this.registerListener();

        RoutingService.getInstance().routeToInitialContext(true);

        this.state.initialized = true;
        this.state.loading = false;

        const end = Date.now();

        console.debug(`mount base template: ${end - start} ms.`);
        console.groupEnd();

        // scroll element into view if needed and focused
        this.focusListener = (event): void => {
            if (event?.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
                // ignore some elements
                // they could be to large (click target (cursor) will maybe be moved out of sight)
                // also they have some sort of "scroll handling on focus" by browser (cursor position)
                if (event.target.matches('div[role="textbox"],textarea')) {
                    return;
                }
                // wait to prevent unnecessary scrolling (last focused element should win)
                if (this.focusTimeout) {
                    clearTimeout(this.focusTimeout);
                    this.focusTimeout = undefined;
                }
                let timeout = 25;
                // wait a little longer for "old" dropdowns, because our positioning for the "expanded list"
                // (setDropdownStyle) will interfere with the scrolling and the focused element
                // could be not in sight anymore after scrolling
                // (probably because of the repositioning because of the scrolling itself (this.reposition))
                if (event.target.id?.match(/^form-list-/)) {
                    timeout = 125;
                }
                this.focusTimeout = setTimeout(() => {
                    if (
                        event.target instanceof HTMLElement &&
                        event.target.matches(':focus-visible') &&
                        event.target.isConnected
                    ) {
                        BrowserUtil.scrollIntoViewIfNeeded(event.target, { inline: 'start', block: 'start' });
                    }
                }, timeout);
            }
        };
        document.addEventListener('focusin', this.focusListener, false);
    }

    public onDestroy(): void {
        super.onDestroy();
        if (this.focusTimeout) {
            clearTimeout(this.focusTimeout);
            this.focusTimeout = undefined;
        }
        if (this.focusListener) {
            document.removeEventListener('focusin', this.focusListener, false);
        }
    }

    private registerListener(): void {
        super.registerEventSubscriber(
            function (data: any, eventId: string): void {
                this.state.loading = data.loading;
                this.state.loadingHint = data.hint;
            },
            [ApplicationEvent.APP_LOADING]
        );

        super.registerEventSubscriber(
            function (data: any, eventId: string): void {
                this.state.applicationTemplate = KIXModulesService.getComponentTemplate(data?.componentId);
                this.state.applicationTemplateData = data?.data || {};
            },
            [ApplicationEvent.SWITCH_APPLICATION_TEMPLATE]
        );

        ContextService.getInstance().registerListener({
            contextServiceListenerId: 'BASE-TEMPLATE',
            contextChanged: (contextId: string, context: Context, type: ContextType) => {
                this.resizeHandling();
            },
            contextRegistered: () => { return; },
            beforeDestroy: () => null
        });

        super.registerEventSubscriber(
            function (data: any, eventId: string): void {
                this.state.reload = true;

                setTimeout(() => {
                    this.state.reload = false;
                }, 25);
            },
            [ApplicationEvent.REFRESH]
        );

        super.registerEventSubscriber(
            function (data, eventId: MobileShowEvent | string): void {
                if (data === MobileShowEventData.SHOW_MAIN_MENU) {
                    this.state.activeMobile = 1;
                }
                else if (data === MobileShowEventData.SHOW_LEFT_SIDEBAR) {
                    this.state.activeMobile = 2;
                }
                else if (data === MobileShowEventData.SHOW_RIGHT_SIDEBAR) {
                    this.state.activeMobile = 3;
                }
                else if (data) {
                    this.state.activeMobile = 4;
                }
                else {
                    this.state.activeMobile = null;
                }
            },
            [MobileShowEvent.SHOW_MOBILE]
        );

        window.addEventListener('resize', this.resizeHandling.bind(this), false);
    }

    private resizeHandling(): void {
        this.state.isMobile = Boolean(window.innerWidth <= KIXStyle.MOBILE_BREAKPOINT);
    }

}

module.exports = Component;
