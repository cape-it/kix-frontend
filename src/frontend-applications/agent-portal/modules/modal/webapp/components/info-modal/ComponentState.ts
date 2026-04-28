import { AbstractComponentState } from '../../../../base-components/webapp/core/AbstractComponentState';

export class ComponentState extends AbstractComponentState {

    public constructor(
        public template: any = null,
        public templateData: any = {},
        public title: string = ''
    ) {
        super();
    }

}