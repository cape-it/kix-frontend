/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IdService } from '../../../../../../model/IdService';
import { AbstractComponentState } from '../../../../../base-components/webapp/core/AbstractComponentState';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public currentValue: string = null,
        public noImages: boolean = false,
        public editorId: string = IdService.generateDateBasedId('editor'),
        public prepared: boolean = false,
        public readonly: boolean = false,
        public editorTemplate: any = null,
        public externallyUpdated: boolean = false,
        public isInvalid = false
    ) {
        super();
    }

}
