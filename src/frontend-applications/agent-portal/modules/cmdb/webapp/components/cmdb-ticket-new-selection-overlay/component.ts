/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */


import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { TreeNode } from '../../../../base-components/webapp/core/tree';
import { TicketDialogUtil } from '../../../../ticket/webapp/core';
import { ComponentState } from './ComponentState';

class Component extends AbstractMarkoComponent<ComponentState> {

    private selectedNode: number;
    private objects = [];
    private values: number[] = [];
    private properties: string[] = [];
    private objectType: KIXObjectType | string = '';

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
        this.state.loadNodes = this.load.bind(this);
        this.state.placeholder = input?.placeholder;
        this.state.hint = input?.hint;
        this.state.label = input?.label;

        this.objectType = input?.objectType;
        this.values = input?.values;
        this.properties = input?.properties;
    }

    public async load(): Promise<TreeNode[]> {

        const objects = await KIXObjectService.loadObjects(
            this.objectType, this.values
        ).catch((error) => []);

        let nodes: TreeNode[] = [];
        if ( objects ) {
            this.objects = objects;
            nodes = await KIXObjectService.prepareTree(objects);
        }

        return nodes;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    public nodesChanged(nodes: TreeNode[]): void {
        this.selectedNode = nodes && nodes.length ? nodes[0].id : null;
    }

    public async keyPressed(event: any): Promise<void> {
        if (event.key === 'Enter') {
            this.closeOverlay(true);
        }
    }

    public inputClicked(event: any): void {
        event.stopPropagation();
        event.preventDefault();
    }

    public async closeOverlay(submit: boolean = false): Promise<void> {
        if (submit && this.selectedNode) {
            const object = this.objects?.find( (o) => o.ID === this.selectedNode);
            const additionalInformations = await KIXObjectService.prepareParameters(
                this.objectType,object,this.properties
            );
            TicketDialogUtil.createTicket(
                undefined, undefined, undefined, undefined,
                additionalInformations
            );
            (this as any).emit('closeOverlay');
        } else {
            (this as any).emit('closeOverlay');
        }
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;
