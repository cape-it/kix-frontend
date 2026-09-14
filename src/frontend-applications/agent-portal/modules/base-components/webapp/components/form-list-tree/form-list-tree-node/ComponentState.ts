/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractComponentState } from '../../../core/AbstractComponentState';
import { TreeNode } from '../../../core/tree';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public node: TreeNode,
        public nodeId: string = null,
        public description: string = 'Translatable#This list entry contains additional information that can be accessed by using the Tab key.',
        public hasChildren: boolean = false
    ) {
        super();
    }

}
