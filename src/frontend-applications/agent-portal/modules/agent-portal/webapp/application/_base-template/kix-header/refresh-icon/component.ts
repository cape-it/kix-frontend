/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { EventService } from '../../../../../../base-components/webapp/core/EventService';
import { Context } from '../../../../../../../model/Context';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { AbstractMarkoComponent } from '../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextEvents } from '../../../../../../base-components/webapp/core/ContextEvents';
import { ApplicationEvent } from '../../../../../../base-components/webapp/core/ApplicationEvent';
import { ContextService } from '../../../../../../base-components/webapp/core/ContextService';

class Component extends AbstractMarkoComponent<ComponentState> {

    public state: ComponentState;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Refresh'
        ]);

        const context = ContextService.getInstance().getActiveContext();
        if (context) {
            this.contextInstanceId = context.instanceId;
            this.state.refreshRequired = context.isRefreshRequired();
        }

        super.registerEventSubscriber(
            async function (data: Context, eventId: string): Promise<void> {
                if (data) {
                    if (eventId === ContextEvents.CONTEXT_CHANGED) {
                        this.contextInstanceId = data.instanceId;
                        this.state.refreshRequired = data.isRefreshRequired();
                    } else if (
                        eventId === ApplicationEvent.REFRESH_CONTENT &&
                        this.contextInstanceId === data
                    ) {
                        this.state.refreshRequired = false;
                    } else if (this.contextInstanceId === data.instanceId) {
                        this.state.refreshRequired = true;
                    }
                }
            },
            [
                ContextEvents.CONTEXT_CHANGED,
                ContextEvents.CONTEXT_UPDATE_REQUIRED,
                ApplicationEvent.REFRESH_CONTENT
            ]
        );
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public refresh(event: KeyboardEvent | MouseEvent): void {
        if (event instanceof KeyboardEvent) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                EventService.getInstance().publish(ApplicationEvent.REFRESH_CONTENT, this.contextInstanceId);
            }
        } else if (event instanceof MouseEvent && event.button === 0) {
            EventService.getInstance().publish(ApplicationEvent.REFRESH_CONTENT, this.contextInstanceId);
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
