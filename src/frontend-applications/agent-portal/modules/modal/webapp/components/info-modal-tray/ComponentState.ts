import { AbstractComponentState } from '../../../../base-components/webapp/core/AbstractComponentState';

export class ComponentState extends AbstractComponentState {

   public constructor(
       public title: string = 'info-modal Component'
   ) {
       super();
   }

}