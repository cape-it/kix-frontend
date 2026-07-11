/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractComponentState } from '../../../../../../../../base-components/webapp/core/AbstractComponentState';
import { Row } from '../../../../../../../model/Row';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public selected: boolean = false,
        public selectable: boolean = false,
        public row: Row = null
    ) {
        super();
    }

}