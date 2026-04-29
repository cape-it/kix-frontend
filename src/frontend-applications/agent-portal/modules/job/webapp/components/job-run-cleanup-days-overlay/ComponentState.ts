/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractComponentState } from '../../../../base-components/webapp/core/AbstractComponentState';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public max: number = 100,
        public min: number = 0,
        public canEmpty: boolean = true,
        public hint: string = 'Translatable#Clean Up job runs older than XX days (24h)',
        public label: string = 'Translatable#Days',
        public placeholder: string = 'Translatable#Days',
        public error: string = '',
        public title: string = 'Translatable#Clean Up job runs'
    ) {
        super();
    }

}
