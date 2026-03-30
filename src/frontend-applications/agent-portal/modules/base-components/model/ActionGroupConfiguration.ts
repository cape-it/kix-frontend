/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ObjectIcon } from '../../icon/model/ObjectIcon';

export class ActionGroupConfiguration {

    public constructor(
        public id: string | number = null,
        public actions: string[] = null,
        public rank: number = null,
        public text: string = null,
        public icon: string | ObjectIcon = null,
    ) { }

}