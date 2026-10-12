/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { RoutingConfiguration } from '../../../../../../../../model/configuration/RoutingConfiguration';
import { AbstractComponentState } from '../../../../../../../base-components/webapp/core/AbstractComponentState';
import { Cell } from '../../../../../../model/Cell';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public routingConfiguration: RoutingConfiguration = null,
        public object: any = null,
        public objectId: string | number = null,
        public showDefaultCell: boolean = true,
        public stateClasses: string[] = null,
        public loading: boolean = true,
        public asLink: boolean = false,
        public cell: Cell = null,
        public value: any = null
    ) {
        super();
    }

}
