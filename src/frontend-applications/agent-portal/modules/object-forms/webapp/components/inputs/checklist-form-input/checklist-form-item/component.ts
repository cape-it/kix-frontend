/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { DateTimeUtil } from '../../../../../../base-components/webapp/core/DateTimeUtil';
import { DynamicFieldFormUtil } from '../../../../../../base-components/webapp/core/DynamicFieldFormUtil';
import { TreeNode } from '../../../../../../base-components/webapp/core/tree';
import { CheckListItem } from '../../../../../../dynamic-fields/model/CheckListItem';
import { TranslationService } from '../../../../../../translation/webapp/core/TranslationService';
import { ComponentState } from './ComponentState';

class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.item = input.item;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        const states = this.state.item.inputStates || DynamicFieldFormUtil.getDefaultChecklistStates();
        this.state.nodes = states.map((s) => new TreeNode(s.value, s.value, s.icon));
        this.state.selectedNode = this.state.nodes.find(
            (n) => n.id.toLowerCase() === this.state.item?.value?.toLowerCase() && n.id !== '-'
        );


        if (this.state.item.showLastChangeDate && this.state.item.lastChangeDate) {
            const changeDate = new Date(this.state.item.lastChangeDate);
            this.state.lastChangeDate = await DateTimeUtil.getLocalDateTimeString(changeDate);
        }

        this.state.prepared = true;

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#show dropdown'
        ]);

    }

    public valueChanged(event: any): void {
        if (event?.stopPropagation) {
            event.stopPropagation();
        }

        if (event?.preventDefault) {
            event.preventDefault();
        }

        this.state.item.value = event.target.value;
        this.setChangeDate();
        (this as any).emit('itemValueChanged', this.state.item);
    }

    public async nodeSelected(node: TreeNode, event: any): Promise<void> {
        if (event?.preventDefault) {
            event.preventDefault();
        }
        this.state.selectedNode = node;
        if (this.state.selectedNode) {
            this.state.item.value = this.state.selectedNode.id;
        } else {
            this.state.item.value = '-';
        }
        this.setChangeDate();
        (this as any).emit('itemValueChanged', this.state.item);
    }

    public itemValueChanged(item: CheckListItem): void {
        (this as any).emit('itemValueChanged', item);
    }

    private async setChangeDate(): Promise<void> {
        const changeDate = new Date();
        this.state.item.lastChangeDate = changeDate.getTime();
        this.state.lastChangeDate = await DateTimeUtil.getLocalDateTimeString(changeDate);
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
