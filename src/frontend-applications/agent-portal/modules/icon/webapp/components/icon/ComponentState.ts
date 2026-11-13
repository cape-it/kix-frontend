/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IdService } from '../../../../../model/IdService';
import { AbstractComponentState } from '../../../../base-components/webapp/core/AbstractComponentState';
import { ObjectIcon } from '../../../model/ObjectIcon';


export class ComponentState extends AbstractComponentState {

    public constructor(
        public base64: boolean = false,
        public content: string = null,
        public contentType: string = null,
        public showUnknown: boolean = false,
        public iconId: string = IdService.generateDateBasedId(),
        public tooltip: string = '',
        public srcPath: string = null,
        public fallbackLoaded: boolean = false,
        public iconInitials: string = null,
        public showInitials: boolean = false
    ) {
        super();
    }

}
