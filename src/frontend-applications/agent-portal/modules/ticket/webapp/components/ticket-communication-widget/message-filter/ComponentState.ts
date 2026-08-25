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
        public filterValue: string = '',
        public filterAttachment: boolean = false,
        public filterExternal: boolean = false,
        public filterInternal: boolean = false,
        public filterCustomer: boolean = false,
        public filterUnread: boolean = false,
        public filterMyArticles: boolean = false,
        public isFilterDateBefore: boolean = true,
        public selectedDate: string = '',
        public searchPlaceholder: string = 'Search',
        public Id: string = IdService.generateDateBasedId(),
    ) {
        super();
    }

}