/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ContextMenuStateComponentState } from '../../../../../../base-components/webapp/core/ContextMenuStateComponentState';
import { QueueInformation } from './QueueInformation';

export class ComponentState extends ContextMenuStateComponentState {

    public constructor(
        public queues: QueueInformation[] = [],
        public prepared: boolean = false,
        public isMobile: boolean = false,
        public tagPrefix: string = 'myqueues',
        public description: string = 'Translatable#This button has a submenu that can be opened or closed using the spacebar. You can navigate within the submenu using the arrow keys. Pressing Enter executes the selected item from the submenu.'
    ) {
        super();
    }

}
