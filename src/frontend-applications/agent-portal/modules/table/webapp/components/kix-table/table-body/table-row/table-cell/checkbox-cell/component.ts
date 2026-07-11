/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { TranslationService } from '../../../../../../../../translation/webapp/core/TranslationService';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private bindingIds: string[] = [];


    public onCreate(): void {
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (this.bindingIds?.length) {
            this.state.row?.removeBindings(this.bindingIds);
        }
        this.state.row = input.row;
        this.state.selectable = input.selectable;
        this.state.selected = input.selected;
        this.bindingIds = [];
        this.bindingIds.push(
            this.state.row.addBinding('selected', (selected: boolean) => {
                this.state.selected = selected;
                (this as any).emit('updateSelected', this.state.selected);
            })
        );
    }

    public async onMount(): Promise<void> {
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Select entry'
        ]);
    }

    public changeSelect(event: any): void {
        event.stopPropagation();
        event.preventDefault();

        this.state.selected = !this.state.selected;
        (this as any).emit('changeSelect', this.state.selected);
    }

}

module.exports = Component;