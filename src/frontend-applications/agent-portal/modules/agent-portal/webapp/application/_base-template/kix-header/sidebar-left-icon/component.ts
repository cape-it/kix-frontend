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
import { MobileShowEvent } from '../../../../../model/MobileShowEvent';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { MobileShowEventData } from '../../../../../model/MobileShowEventData';
import { AbstractMarkoComponent } from '../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextEvents } from '../../../../../../base-components/webapp/core/ContextEvents';
import { Context } from '../../../../../../../model/Context';

class Component extends AbstractMarkoComponent<ComponentState> {

    public state: ComponentState;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Open left sidebar'
        ]);

        const sidbebars = await this.context?.getSidebarsLeft();
        this.state.hasSidebarsLeft = Boolean(sidbebars?.length);

        super.registerEventSubscriber(
            async function (data: Context, eventId: string): Promise<void> {
                const sidbebars = await data?.getSidebarsLeft();
                this.state.hasSidebarsLeft = Boolean(sidbebars?.length);
            },
            [ContextEvents.CONTEXT_CHANGED]
        );
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public showMobileLeftSidebar(event: KeyboardEvent | MouseEvent): void {
        if (event instanceof KeyboardEvent) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                EventService.getInstance().publish(MobileShowEvent.SHOW_MOBILE, MobileShowEventData.SHOW_LEFT_SIDEBAR);
            }
        } else if (event instanceof MouseEvent && event.button === 0) {
            EventService.getInstance().publish(MobileShowEvent.SHOW_MOBILE, MobileShowEventData.SHOW_LEFT_SIDEBAR);
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
