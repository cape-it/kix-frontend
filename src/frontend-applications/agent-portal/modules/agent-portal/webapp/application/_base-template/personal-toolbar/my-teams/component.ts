/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXStyle } from '../../../../../../base-components/model/KIXStyle';
import { ContextMenuStateComponent } from '../../../../../../base-components/webapp/core/ContextMenuStateComponent';
import { ContextService } from '../../../../../../base-components/webapp/core/ContextService';
import { TicketContext } from '../../../../../../ticket/webapp/core';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { ComponentState } from './ComponentState';
import { MyTeamsEventHandler } from './MyTeamsEventHandler';
import { QueueInformation } from './QueueInformation';

class Component extends ContextMenuStateComponent<ComponentState> {

    private myTeamsEventHandler: MyTeamsEventHandler;
    private resizeListener: EventListener;

    public onCreate(input: any): void {
        super.onCreate(input, 'personal-toolbar/my-teams');
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#My Queues', this.state.description
        ]);

        this.myTeamsEventHandler = new MyTeamsEventHandler(
            (queueInformation: QueueInformation[]) => {
                this.state.prepared = false;
                this.state.queues = queueInformation;
                setTimeout(() => this.initNavigation(false), 50);
            }
        );

        this.myTeamsEventHandler.init();

        this.resizeListener = (): void => { this.resizeHandling(); };
        window.addEventListener('resize', this.resizeListener, false);
        this.resizeHandling();
    }

    public onDestroy(): void {
        super.onDestroy();
        window.removeEventListener('resize', this.resizeListener, false);
        this.myTeamsEventHandler?.destroy();
    }

    public async queueClicked(queueInfo: QueueInformation): Promise<void> {
        const context = await ContextService.getInstance().setActiveContext(TicketContext.CONTEXT_ID) as TicketContext;
        context.setQueue(queueInfo.queueId);
    }

    public async openMyTeams(event: any): Promise<void> {
        if (event?.key && event?.key !== 'Enter') {
            return;
        }
        const context = await ContextService.getInstance().setActiveContext(TicketContext.CONTEXT_ID) as TicketContext;
        const menu: HTMLElement = (this as any).getEl(`${this.state.tagPrefix}-list`);
        if (menu?.ariaActiveDescendantElement) {
            const id = Number(menu.ariaActiveDescendantElement.id.replace('myqueue-', ''));
            menu.setAttribute('aria-activedescendant', '');
            context.setQueue(id);
        }
        else {
            context.setQueue(0);
        }
    }

    private resizeHandling(): void {
        this.state.isMobile = Boolean(window.innerWidth <= KIXStyle.MOBILE_BREAKPOINT);
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

    public async initNavigation(emptyOnEnter?: boolean): Promise<void> {
        this.state.prepared = true;
        super.initNavigation(emptyOnEnter);
    }
}

module.exports = Component;
