/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { DateTimeUtil } from '../../../../../base-components/webapp/core/DateTimeUtil';
import { InputFieldTypes } from '../../../../../base-components/webapp/core/InputFieldTypes';
import { PlaceholderService } from '../../../../../base-components/webapp/core/PlaceholderService';
import { FormValueProperty } from '../../../../model/FormValueProperty';
import { DateTimeFormValue } from '../../../../model/FormValues/DateTimeFormValue';
import { ObjectFormValue } from '../../../../model/FormValues/ObjectFormValue';
import { ObjectFormEvent } from '../../../../model/ObjectFormEvent';
import { ObjectFormEventData } from '../../../../model/ObjectFormEventData';
import { ObjectFormConfigurationContext } from '../../../core/ObjectFormConfigurationContext';
import { ObjectFormHandler } from '../../../core/ObjectFormHandler';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private bindingIds: string[];
    private formValue: DateTimeFormValue;
    private formHandler: ObjectFormHandler;

    private value: string;

    private setValueTimeout: any;

    public onCreate(input: any): void {
        super.onCreate(input, 'inputs/datetime-form-input');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (this.formValue?.instanceId !== input.formValue?.instanceId) {
            this.formValue?.removePropertyBinding(this.bindingIds);
            this.formValue = input.formValue;
            this.update();
        }
        this.state.isInvalid = !this.formValue.valid;
    }

    private async update(): Promise<void> {
        this.bindingIds = [];

        this.bindingIds.push(
            this.formValue.addPropertyBinding(FormValueProperty.READ_ONLY, (formValue: ObjectFormValue) => {
                this.state.readonly = formValue.readonly;
            }),
            this.formValue.addPropertyBinding(FormValueProperty.VALUE, (formValue: ObjectFormValue) => {
                this.value = this.formValue?.value;
                this.updateValue();
            })
        );

        this.state.readonly = this.formValue?.readonly;

        this.updateValue();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.displayInputChangeButton = this.context.contextId === ObjectFormConfigurationContext.CONTEXT_ID;
        this.formHandler = await this.context.getFormManager().getObjectFormHandler();
        this.state.inputType = this.formValue?.inputType || InputFieldTypes.DATE;

        this.value = this.formValue?.value;

        this.updateValue();

        if (this.formValue?.value) {
            if (this.state.usePlaceholderDateValue) {
                const placeholders = PlaceholderService.getInstance().extractPlaceholders(this.formValue.value);
                if (!placeholders.length) {
                    this.formHandler.objectFormValidator?.validate(this.formValue, true);
                }
            } else {
                this.formHandler.objectFormValidator?.validate(this.formValue, true);
            }
        }

        if (this.formValue.minDate) {
            this.state.minDate = DateTimeUtil.getKIXDateString(new Date(this.formValue.minDate));
        }

        if (this.formValue.maxDate) {
            this.state.maxDate = DateTimeUtil.getKIXDateString(new Date(this.formValue.maxDate));
        }

        super.registerEventSubscriber(
            function (data: ObjectFormEventData, eventId: string): void {
                if (this.context?.instanceId === data.contextInstanceId) {
                    if (data.blocked) {
                        this.state.readonly = true;
                    } else {
                        this.state.readonly = this.formValue.readonly;
                    }
                }
            },
            [ObjectFormEvent.BLOCK_FORM]
        );

        this.state.prepared = true;
    }

    private updateValue(): void {
        if (this.value) {
            if (
                // placeholder only in configuration mode
                this.formValue.objectValueMapper?.objectFormHandler?.configurationMode &&
                (
                    (typeof this.value === 'string' && this.value.startsWith('<')) ||
                    // keep placeholder mode also if it was activated and string is not a usable placeholder yet
                    this.state.usePlaceholderDateValue
                )
            ) {
                this.state.usePlaceholderDateValue = true;
            } else {
                this.state.usePlaceholderDateValue = false;
                this.state.dateValue = DateTimeUtil.getKIXDateString(new Date(this.value?.toString()));

                if (this.state.inputType === InputFieldTypes.DATE_TIME) {
                    this.state.timeValue = DateTimeUtil.getKIXTimeString(new Date(this.value?.toString()));
                }
                this.setValue();
            }
        }
    }

    public onDestroy(): void {
        super.onDestroy();

        this.formValue?.removePropertyBinding(this.bindingIds);
    }

    public setValue(): void {
        if (this.setValueTimeout) {
            clearTimeout(this.setValueTimeout);
        }

        this.setValueTimeout = setTimeout(() => {
            const dateElement = (this as any).getEl(`date-${this.state.inputId}`);
            const dateValue = dateElement?.value;
            if (dateValue !== null && typeof dateValue !== 'undefined') {
                this.state.dateValue = dateValue;
            }

            const timeElement = (this as any).getEl(`time-${this.state.inputId}`);
            const timeValue = timeElement?.value;
            if (timeValue) {
                this.state.timeValue = timeValue;
            }

            let date: Date;

            const isDate = this.formValue.inputType === InputFieldTypes.DATE;
            const isDateTime = this.formValue.inputType === InputFieldTypes.DATE_TIME;

            if (isDate && this.state.dateValue) {
                date = new Date(this.state.dateValue);
                date.setHours(0, 0, 0, 0);
            } else if (isDateTime) {
                if (!this.state.timeValue) {
                    this.state.timeValue = DateTimeUtil.getKIXTimeString(new Date());
                }
                const dateTimeString = `${this.state.dateValue} ${this.state.timeValue}`;
                date = new Date(dateTimeString);
            }

            this.value = date ? DateTimeUtil.getKIXDateTimeString(date) : null;

            const hasValue = this.value !== '' && typeof this.value !== 'undefined';
            if (hasValue) {
                this.formValue.setFormValue(this.value);
            }
            else {
                this.formHandler.objectFormValidator?.validate(this.formValue, true);
            }
        }, 250);
    }

    public inputTypeChanged(): void {
        this.state.usePlaceholderDateValue = !this.state.usePlaceholderDateValue;
    }

}

module.exports = Component;
