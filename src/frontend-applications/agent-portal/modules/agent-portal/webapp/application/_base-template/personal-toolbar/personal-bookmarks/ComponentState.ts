/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ContextMenuStateComponentState } from '../../../../../../base-components/webapp/core/ContextMenuStateComponentState';

export class ComponentState extends ContextMenuStateComponentState {

    public constructor(
        public groups: string[] = [],
        public bookmarksCount: number = 0,
        public tagPrefix: string = 'bookmark',
        public description: string = 'Translatable#This button has a submenu that can be opened or closed using the spacebar. You can navigate within the submenu using the arrow keys. Pressing Enter executes the selected item from the submenu. If the submenu is not open, but you press Enter, the action linked to the button is executed immediately.'
    ) {
        super();
    }

}
