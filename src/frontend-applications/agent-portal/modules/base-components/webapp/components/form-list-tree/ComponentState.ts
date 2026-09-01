/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractComponentState } from '../../core/AbstractComponentState';
import { TreeNode } from '../../core/tree';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public treeId: string = null,
        public focusField: string = null,
        public treeStyle: string = null,
        public nodes: TreeNode[] = [],
        public tabIndex: number = 0
    ) {
        super();
    }

}
