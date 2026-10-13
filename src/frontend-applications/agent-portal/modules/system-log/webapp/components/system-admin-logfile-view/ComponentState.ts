/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IdService } from '../../../../../model/IdService';
import { AbstractComponentState } from '../../../../../modules/base-components/webapp/core/AbstractComponentState';
import { TreeNode } from '../../../../base-components/webapp/core/tree';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public loadLogLevelNodes: () => Promise<TreeNode[]> = null,
        public loadWrapLinesNodes: () => Promise<TreeNode[]> = null,
        public title: string = 'Translatable#View Log File',
        public filter: string = '',
        public tailCount: number = 100,
        public refreshInterval: number = 10,
        public run: boolean = false,
        public prepared: boolean = false,
        public editorId: string = IdService.generateDateBasedId('logview-'),
        public editorAvailable: boolean = true,
        public fallbackContent: string = ''
    ) {
        super();
    }

}
