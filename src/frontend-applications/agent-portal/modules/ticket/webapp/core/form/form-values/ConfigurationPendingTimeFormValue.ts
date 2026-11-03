/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FormFieldConfiguration } from '../../../../../../model/configuration/FormFieldConfiguration';
import { PlaceholderService } from '../../../../../base-components/webapp/core/PlaceholderService';
import { PendingTimeFormValue } from './PendingTimeFormValue';

export class ConfigurationPendingTimeFormValue extends PendingTimeFormValue {

    public async initFormValueByField(field: FormFieldConfiguration): Promise<void> {
        await super.initFormValueByField(field);
        if (this.isRelativeTimeValue) {
            this.inputComponentId = 'relative-datetime-config-input';
        } else {
            this.inputComponentId = 'datetime-form-input';
        }
    }

    public async setFormValue(value: any, force?: boolean): Promise<void> {
        this.value = value;
    }

    protected async initDefaultValue(): Promise<void> {
        if (
            this.objectValueMapper?.objectFormHandler?.configurationMode &&
            this.value &&
            (
                // clear if value does not match field type
                (this.isRelativeTimeValue && this.value.match(/-/)) ||
                (!this.isRelativeTimeValue && !this.value.match(/-/))
            ) &&
            // but keep placeholder in configuration mode
            !PlaceholderService.getInstance().extractPlaceholders(this.value)
        ) {
            this.value = null;
        }
    }

}