/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { TreeHandler, TreeService, TreeNode } from '../../core/tree';
import { IdService } from '../../../../../model/IdService';

class TreeComponent {

    private state: ComponentState;
    private updateTimeout: any;
    private treeHandler: TreeHandler;
    private containerElement: HTMLElement;

    public onCreate(input: any): void {
        this.state = new ComponentState();
        this.state.treeId = input.treeId;
        this.state.focusField = input.focusField;
    }

    public onInput(input: any): void {
        this.state.tabIndex = typeof input.tabIndex !== 'undefined' ? input.tabIndex : 0;
        this.update(input);
    }

    public async onMount(): Promise<void> {
        this.treeHandler = TreeService.getInstance().getTreeHandler(this.state.treeId);
        this.containerElement = document.getElementsByClassName('source-target')[0] as HTMLElement;
        if (this.treeHandler) {
            if (this.containerElement) {
                this.treeHandler.setKeyListenerElement(this.containerElement);
                this.state.focusField = this.containerElement.id;
            }
            this.treeHandler.registerListener(
                IdService.generateDateBasedId(this.state.treeId),
                (nodes: TreeNode[]) => {
                    this.state.nodes = this.treeHandler.getTree();
                }
            );

            this.state.nodes = this.treeHandler.getTree();
        }
        else {
            console.debug(`form-list-tree: no tree handler found: ${this.state.treeId}`);
        }
    }

    public onDestroy(): void {
        if (this.treeHandler && this.containerElement) {
            this.treeHandler.destroy();
        }
    }

    private async update(input: any): Promise<void> {
        if (this.updateTimeout) {
            clearTimeout(this.updateTimeout);
        }

        this.updateTimeout = setTimeout(() => {
            this.state.treeStyle = input.treeStyle;
            const treeHandler = TreeService.getInstance().getTreeHandler(this.state.treeId);
            if (treeHandler) {
                this.state.nodes = treeHandler.getTree();
            }
        }, 50);
    }

    public handleClick(event: any): void {
        event.stopPropagation();
        event.preventDefault();
    }

}

module.exports = TreeComponent;
