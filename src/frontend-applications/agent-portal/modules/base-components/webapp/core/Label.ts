/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { LabelService } from './LabelService';
import { KIXObject } from '../../../../model/kix/KIXObject';
import { ObjectIcon } from '../../../icon/model/ObjectIcon';
import { ModalDescriptor } from '../../../modal/model/ModalDescriptor';

export class Label {

    public constructor(
        public object?: KIXObject,
        public id?: string | number,
        public icon?: string | ObjectIcon,
        public text?: string,
        public additionalText?: string,
        public tooltip?: string,
        public showUnknownIcon: boolean = false,
        public additionalIcons: Array<ObjectIcon | string> = [],
        public infoOverlay: any | ModalDescriptor = null,
        public classes: string[] = [],
        public modalDescriptor?: ModalDescriptor
    ) { }
    public async init(): Promise<void> {
        if (this.object) {
            this.icon = this.icon ?? LabelService.getInstance().getObjectIcon(this.object);
            this.text = this.text ?? await LabelService.getInstance().getObjectText(this.object);
            this.additionalText = this.additionalText ?? LabelService.getInstance().getAdditionalText(this.object);
            const labelTooltip = this.tooltip ?? await LabelService.getInstance().getTooltip(this.object);
            if (labelTooltip && !this.text.includes(labelTooltip)) {
                this.tooltip = this.text + ': ' + labelTooltip;
            } else {
                this.tooltip = this.text;
            }
        }
    }

}
