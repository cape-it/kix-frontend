/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IdService } from '../../../../../../model/IdService';
import { Label } from '../../../../../../modules/base-components/webapp/core/Label';
import { AbstractComponentState } from '../../../core/AbstractComponentState';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public toggled: boolean = false,
        public showToggle: boolean = true,
        public label: Label = null,
        public Id: string = IdService.generateDateBasedId('label-item-')
    ) {
        super();
    }

}
