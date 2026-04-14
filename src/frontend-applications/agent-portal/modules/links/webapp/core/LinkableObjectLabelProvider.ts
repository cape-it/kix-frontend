import { LabelProvider } from '../../../base-components/webapp/core/LabelProvider';

export class LinkableObjectLabelProvider<T = any> extends LabelProvider<T> {

    public async getObjectIdText(object: T): Promise<string> {
        return;
    }

}