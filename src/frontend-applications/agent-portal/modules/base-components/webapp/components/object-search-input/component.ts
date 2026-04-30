/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { FormFieldOptions } from '../../../../../model/configuration/FormFieldOptions';
import { FormInputComponent } from '../../core/FormInputComponent';
import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { ObjectPropertyValue } from '../../../../../model/ObjectPropertyValue';
import { SearchService } from '../../../../search/webapp/core/SearchService';

class Component extends FormInputComponent<any, ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    protected async prepareMount(): Promise<void> {
        const option = this.state.field?.options.find((o) => o.option === FormFieldOptions.OBJECT_TYPE);
        if (option?.value) {
            const searchDefinition = SearchService.getInstance().getSearchDefinition(option.value);

            let ignoreProperties = [];
            const ignoreOption = this.state.field?.options.find((o) => o.option === FormFieldOptions.IGNORE_PROPERTIES);
            if (ignoreOption && Array.isArray(ignoreOption.value)) {
                ignoreProperties = ignoreOption.value;
            }
            this.state.manager = searchDefinition.createFormManager(ignoreProperties);
            this.state.manager.fieldInstanceId = this.state.field?.instanceId;
            // do not mark viewable states as required
            this.state.manager['handleViewableStateType'] = false;

            this.state.manager.reset();
            this.state.manager.init();

            // prepare addtional parameters for manager
            const additionalParameters = this.state.field?.options.find(
                (o) => o.option === FormFieldOptions.ADDITIONAL_MANAGER_PARAMETERS
            );
            if (additionalParameters && typeof additionalParameters.value === 'object') {
                for (const key in additionalParameters.value) {
                    if (key && typeof additionalParameters.value[key] !== 'undefined') {
                        this.state.manager[key] = additionalParameters.value[key];
                    }
                }
            }

            this.state.manager.registerListener(this.state.field?.instanceId, () => {
                const filterCriteria = [];
                const values = this.state.manager.getValues();
                values.forEach((v) => {
                    if (v.value !== null && typeof v.value !== 'undefined') {
                        filterCriteria.push(searchDefinition.getFilterCriteria(v));
                    }
                });
                super.provideValue(filterCriteria, true);
            });
        }
    }

    public onDestroy(): void {
        super.onDestroy();
        this.state.manager?.unregisterListener(this.state.field?.instanceId);
    }

    public async setCurrentValue(): Promise<void> {
        const formInstance = await this.context?.getFormManager()?.getFormInstance();
        const value = formInstance.getFormFieldValue<FilterCriteria[]>(this.state.field?.instanceId);
        if (this.state.manager && value && Array.isArray(value.value)) {
            for (const criteria of value.value) {
                this.state.manager.setValue(
                    new ObjectPropertyValue(criteria.property, criteria.operator, criteria.value)
                );
            }
        }
    }

}

module.exports = Component;
