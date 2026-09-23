/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { BindableObject } from '../../../model/BindableObject';
import { IdService } from '../../../model/IdService';
import { EventService } from '../../base-components/webapp/core/EventService';
import { FormValueProperty } from './FormValueProperty';
import { ObjectFormValue } from './FormValues/ObjectFormValue';
import { ObjectFormEvent } from './ObjectFormEvent';
import { ObjectFormEventData } from './ObjectFormEventData';

export class FormValueBinding {

    public id: string;

    private elementBindings = [];
    private value: any;

    public constructor(
        private formValue: ObjectFormValue, public property: string
    ) {
        this.id = IdService.generateDateBasedId('FormValueBinding');
        this.value = formValue[property];

        try {
            Object.defineProperty(this.formValue, this.property, {
                get: this.valueGetter.bind(this),
                set: this.valueSetter.bind(this)
            });
        } catch (e) {
            console.warn(`Could not create property binding for property: ${property}`);
        }

        if (property === FormValueProperty.VALUE) {
            // FIXME: currently not active because of circle (form => object => form => object ...)
            // object.addBinding(objectProperty, (value: any): void => {
            //     this.value = value;
            //     formValue.setFormValue(value);
            // });
        }
    }

    public destroy(): void {
        return;
    }

    private valueGetter(): any {
        return this.value;
    }

    private valueSetter(val: any): void {
        // no change needed (prevent possible circles)
        if (this.value === val) {
            return;
        }

        this.value = val;

        if (this.property === FormValueProperty.VALUE) {
            this.formValue.setObjectValue(val).then(() => {
                const contextInstanceId = this.formValue.objectValueMapper?.objectFormHandler?.context?.instanceId;
                EventService.getInstance().publish(
                    ObjectFormEvent.OBJECT_FORM_VALUE_CHANGED,
                    new ObjectFormEventData(
                        contextInstanceId, this.formValue.objectValueMapper?.instanceId, null, this.formValue
                    )
                );
            });
        }

        for (const binding of this.elementBindings) {
            if (binding.cb) {
                binding.cb(this.formValue);
            }
        }
    }

    public addBinding(cb: (value: ObjectFormValue) => void): string {
        const binding = {
            id: IdService.generateDateBasedId(),
            cb
        };
        this.elementBindings.push(binding);

        return binding.id;
    }

    public removeBindings(bindingIds: string[]): void {
        for (const id of bindingIds) {
            const index = this.elementBindings.findIndex((b) => b.id === id);
            if (index !== -1) {
                this.elementBindings.splice(index, 1);
            }
        }
    }

}