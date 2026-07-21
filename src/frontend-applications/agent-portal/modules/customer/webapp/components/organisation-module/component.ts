/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { OrganisationContext } from '../../core/context/OrganisationContext';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';

class Component extends AbstractMarkoComponent<ComponentState, OrganisationContext> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.contentWidgets = await this.context.getContent();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Search',
            'Translatable#Help',
            'Translatable#Search Organisations and Contacts'
        ]);

        this.state.placeholder = await TranslationService.translate(
            'Translatable#Please enter a search term for an organisation.'
        );
        this.state.filterValue = this.context.filterValue;
    }

    public keyUp(event: any): void {
        this.state.filterValue = event.target.value;
        if (event.key === 'Enter') {
            this.search();
        }
    }

    public async search(): Promise<void> {
        this.context.setFilterValue(this.state.filterValue);
    }


    public onDestroy(): void {
        super.onDestroy();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
