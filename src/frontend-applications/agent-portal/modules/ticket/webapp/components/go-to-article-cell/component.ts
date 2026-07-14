/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { TicketUIEvent } from '../../../model/TicketUIEvent';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.cell = input.cell;
        if (this.state.cell) {
            const value = this.state.cell.getValue().objectValue;
            this.state.isActive = value !== undefined && value !== null && value !== 0;
        }
    }

    public goToArticleClicked(event: any): void {
        if (event.key && event.key !== 'Enter') {
            return;
        }

        event.stopPropagation();
        event.preventDefault();

        EventService.getInstance().publish(
            TicketUIEvent.SCROLL_TO_ARTICLE, { articleId: this.state.cell.getValue().objectValue }
        );
    }


    public onDestroy(): void {
        super.onDestroy();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.title = await TranslationService.translate('Translatable#Scroll to article');
    }
}

module.exports = Component;
