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
import { Context } from '../../../../../../../model/Context';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { MobileShowEventData } from '../../../../../model/MobileShowEventData';
import { AbstractMarkoComponent } from '../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextEvents } from '../../../../../../base-components/webapp/core/ContextEvents';

class Component extends AbstractMarkoComponent<ComponentState> {

    public state: ComponentState;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Open right sidebar'
        ]);

        const sidebars = await this.context?.getSidebarsRight();
        this.state.hasSidebarsRight = Boolean(sidebars?.length);

        super.registerEventSubscriber(
            async function (data: Context, eventId: string): Promise<void> {
                const sidbebars = await data?.getSidebarsRight();
                this.state.hasSidebarsRight = Boolean(sidbebars?.length);
            },
            [ContextEvents.CONTEXT_CHANGED]
        );
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public showMobileRightSidebar(event: KeyboardEvent | MouseEvent): void {
        if (event instanceof KeyboardEvent) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                EventService.getInstance().publish(MobileShowEvent.SHOW_MOBILE, MobileShowEventData.SHOW_RIGHT_SIDEBAR);
            }
        } else if (event instanceof MouseEvent && event.button === 0) {
            EventService.getInstance().publish(MobileShowEvent.SHOW_MOBILE, MobileShowEventData.SHOW_RIGHT_SIDEBAR);
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
