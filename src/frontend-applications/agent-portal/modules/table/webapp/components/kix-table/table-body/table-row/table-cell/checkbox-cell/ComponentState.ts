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