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
import { TableEvent } from '../../../../../../../model/TableEvent';
import { TableEventData } from '../../../../../../../model/TableEventData';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input, 'kix-table/table-body/table-row/table-cell/checkbox-cell');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.row = input.row;
        this.state.selectable = input.selectable;
        if (this.state.selected !== input.selected) {
            this.state.selected = input.selected;
        }
    }

    public async onMount(): Promise<void> {
        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Select entry'
        ]);
        super.registerEventSubscriber(
            function (data: TableEventData, eventId: string): void {
                if (
                    eventId === TableEvent.ROW_SELECTION_CHANGED &&
                    data?.rowId === this.state.row.getRowId()
                ) {
                    this.state.selected = this.state.row.isSelected();
                }
            },
            [
                TableEvent.ROW_SELECTION_CHANGED
            ]
        );
    }

    public changeSelect(event: any): void {
        event.stopPropagation();
        event.preventDefault();

        this.state.selected = !this.state.selected;
        this.state.row.select(this.state.selected);

        (this as any).emit('changeSelect', this.state.selected);
    }

}

module.exports = Component;