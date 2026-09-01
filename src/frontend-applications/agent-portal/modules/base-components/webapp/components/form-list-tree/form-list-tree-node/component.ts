/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentInput } from './ComponentInput';
import { ComponentState } from './ComponentState';
import { TreeHandler, TreeService, TreeNode } from '../../../core/tree';
import { IdService } from '../../../../../../model/IdService';
import { BrowserUtil } from '../../../../../../modules/base-components/webapp/core/BrowserUtil';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';

class TreeNodeComponent {

    private state: ComponentState;
    private treeId: string;
    private focusField: string;
    private treeHandler: TreeHandler;

    public onCreate(input: any): void {
        this.state = new ComponentState(input.node);
    }

    public onInput(input: ComponentInput): void {
        this.state.node = input.node;
        this.treeId = input.treeId;
        this.focusField = input?.focusField;
    }

    public async onMount(): Promise<void> {
        this.state.nodeId = this.treeId + '-node-' + this.state.node.id;
        this.treeHandler = TreeService.getInstance().getTreeHandler(this.treeId);
        this.treeHandler.registerListener(
            IdService.generateDateBasedId('tree-node'), (nodes: TreeNode[]) => (this as any).setStateDirty()
        );

        this.state.translations = await TranslationService.createTranslationObject(
            [this.state.description]
        );
    }

    public onUpdate(): void {
        const element = (this as any).getEl(this.state.nodeId);
        if (element) {
            if (this.state.node.navigationNode) {
                BrowserUtil.scrollIntoViewIfNeeded(element);
                const parentElement = document.getElementById(this.focusField);
                if (parentElement) {
                    parentElement.setAttribute('aria-activedescendant', this.state.nodeId);
                }
            }
        }
    }

    public onDestroy(): void {
        this.state.node = null;
    }

    public hasChildren(): boolean {
        const hasChildren = (this.state.node.children && this.state.node.children.length > 0);
        if (hasChildren) {
            const element = (this as any).getEl(this.state.nodeId);
            if (element) {
                element.setAttribute('aria-haspopup', 'listbox');
                element.setAttribute('aria-owns', `sub-${this.state.nodeId}`);
                element.setAttribute('aria-controls', `sub-${this.state.nodeId}`);
            }
        }
        return hasChildren;
    }

    public getLabel(): string {
        let title = this.state.node.label;
        if (this.state.node?.properties?.length) {
            const values = this.state.node.properties.map((prop) => prop.value);
            title += ' (' + values.join('|') + ')';
        }
        return title;
    }

    public nodeClicked(): void {
        if (this.treeHandler && this.state.node.selectable) {
            this.treeHandler.setSelection([this.state.node], !this.state.node.selected);
        }
    }

    public keydown(isListItem: boolean = false, event: KeyboardEvent): void {
        if (isListItem && event.key === 'Tab') {
            let li;
            const target = event.target as HTMLElement;
            if (target.tagName === 'BUTTON') {
                li = target.parentElement;
            } else {
                li = target;
            }
            if (li === li.parentElement.firstElementChild && event.shiftKey ||
                li === li.parentElement.lastElementChild && !event.shiftKey) {
                const target = document.getElementsByClassName('source-target')[0] as HTMLElement;
                if (target) {
                    event.preventDefault();
                    target.focus();
                }
            }
        }
        if (isListItem && event.key === 'Enter') {
            this.nodeClicked();
        }
    }

    public toggleNode(event: any): void {
        event.stopPropagation();
        event.preventDefault();

        if (this.treeHandler) {
            this.treeHandler.toggleNode(this.state.node);
        }
    }

    public getToolTip(): string {
        return this.state.node.tooltip;
    }

}

module.exports = TreeNodeComponent;
