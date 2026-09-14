/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { EventService } from '../../../../../base-components/webapp/core/EventService';
import { MobileShowEvent } from '../../../../model/MobileShowEvent';
import { ContextEvents } from '../../../../../base-components/webapp/core/ContextEvents';
import { MobileShowEventData } from '../../../../model/MobileShowEventData';
import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {

    public state: ComponentState;
    private focusOnCloseElement: any;
    private escListener: EventListener;
    private resizeListener: EventListener;

    public onCreate(input: any): void {
        super.onCreate(input, 'mobile-shields');
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.translations = await TranslationService.createTranslationObject(
            ['Translatable#Close']
        );

        this.resizeListener = (): void => { this.resizeHandling(); };
        window.addEventListener('resize', this.resizeListener, false);
        this.resizeHandling();

        this.escListener = (event: KeyboardEvent): void => {
            if (event?.key === 'Escape') {
                this.closeMobile();
            }
        };

        super.registerEventSubscriber(
            function (data: MobileShowEventData, eventId: MobileShowEvent): void {
                if (eventId === MobileShowEvent.CLOSE_ALL_TABS_MOBILE) {
                    this.closeMobile();
                }
                else if (data === MobileShowEventData.SHOW_TOOLBAR || data === MobileShowEventData.SHOW_RIGHT_SIDEBAR) {
                    this.state.activeMobile = 2;
                    this.focusOnCloseElement = document.activeElement;
                    document.addEventListener('keydown', this.escListener, false);
                }
                else if (data) {
                    this.state.activeMobile = 1;
                    this.focusOnCloseElement = document.activeElement;
                    document.addEventListener('keydown', this.escListener, false);
                }
                else {
                    this.state.activeMobile = null;
                    if (
                        this.focusOnCloseElement instanceof HTMLElement &&
                        this.focusOnCloseElement !== document.activeElement
                    ) {
                        this.focusOnCloseElement.focus({ focusVisible: true });
                    }
                    document.removeEventListener('keydown', this.escListener, false);
                }
            },
            [
                MobileShowEvent.SHOW_MOBILE,
                MobileShowEvent.CLOSE_ALL_TABS_MOBILE
            ]
        );

        super.registerEventSubscriber(this.closeMobile, [ContextEvents.CONTEXT_CHANGED]);
    }

    public onDestroy(): void {
        super.onDestroy();
        window.removeEventListener('resize', this.resizeListener, false);
        document.removeEventListener('keydown', this.escListener, false);
    }

    private resizeHandling(): void {
        this.closeMobile();
    }

    public close(event: KeyboardEvent): void {
        if (event instanceof KeyboardEvent && (event?.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            this.closeMobile();
        }
    }

    public closeMobile(): void {
        EventService.getInstance().publish(MobileShowEvent.SHOW_MOBILE, null);
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
