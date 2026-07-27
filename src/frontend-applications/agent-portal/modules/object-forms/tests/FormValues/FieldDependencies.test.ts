/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { ObjectFormValue } from '../../model/FormValues/ObjectFormValue';
import { TicketObjectFormValueMapper } from '../../../ticket/webapp/core/form/TicketObjectFormValueMapper';
import { ObjectFormHandler } from '../../webapp/core/ObjectFormHandler';
import { Ticket } from '../../../ticket/model/Ticket';
import { DynamicFieldValue } from '../../../dynamic-fields/model/DynamicFieldValue';
import { FormConfiguration } from '../../../../model/configuration/FormConfiguration';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { FormPageConfiguration } from '../../../../model/configuration/FormPageConfiguration';
import { FormGroupConfiguration } from '../../../../model/configuration/FormGroupConfiguration';
import { FormFieldConfiguration } from '../../../../model/configuration/FormFieldConfiguration';
import { TicketProperty } from '../../../ticket/model/TicketProperty';
import { KIXObjectProperty } from '../../../../model/kix/KIXObjectProperty';
import { FormFieldOption } from '../../../../model/configuration/FormFieldOption';
import { DynamicFormFieldOption } from '../../../dynamic-fields/webapp/core';
import { KIXObjectService } from '../../../base-components/webapp/core/KIXObjectService';
import { DynamicField } from '../../../dynamic-fields/model/DynamicField';
import { DynamicFieldTypes } from '../../../dynamic-fields/model/DynamicFieldTypes';
import { DynamicFieldObjectFormValue } from '../../model/FormValues/DynamicFieldObjectFormValue';
import { FormConfigurationUtil } from '../../webapp/core/FormConfigurationUtil';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('ObjectFormValue - FieldDependencies', () => {

    describe('Check dependencies between form fields', () => {
        let valueMapper: TicketObjectFormValueMapper;
        let ticket: Ticket;

        let originalLoadDynamicField;

        let prioValue: ObjectFormValue;
        let stateValue: ObjectFormValue;
        let typeValue: ObjectFormValue;

        let dfAFormValue: ObjectFormValue;
        let dfBFormValue: ObjectFormValue;
        let dfCFormValue: ObjectFormValue;

        before(async () => {
            originalLoadDynamicField = KIXObjectService.loadDynamicField;
            KIXObjectService.loadDynamicField = async (name: string): Promise<DynamicField> => {
                const df = new DynamicField();
                df.Name = name;
                df.FieldType = DynamicFieldTypes.TEXT;
                df.Label = name;
                df.ObjectType = KIXObjectType.TICKET;
                return df;
            };

            ticket = createTestTicket();

            valueMapper = new TicketObjectFormValueMapper(new ObjectFormHandler(null));
            valueMapper.setFormConfiguration(createTestForm());

            prioValue = new TestObjectFormValue(TicketProperty.PRIORITY_ID, ticket, valueMapper);
            valueMapper.addFormValue(prioValue);

            stateValue = new TestObjectFormValue(TicketProperty.STATE_ID, ticket, valueMapper);
            valueMapper.addFormValue(stateValue);

            typeValue = new TestObjectFormValue(TicketProperty.TYPE_ID, ticket, valueMapper);
            valueMapper.addFormValue(typeValue);

            const dfFormValue = new DynamicFieldObjectFormValue(KIXObjectProperty.DYNAMIC_FIELDS, ticket, this, null);
            valueMapper.addFormValue(dfFormValue);

            dfAFormValue = new TestObjectFormValue('dfA', ticket, valueMapper);
            dfAFormValue.value = 1;
            (dfAFormValue as any).dfName = 'dfA';
            dfFormValue.formValues.push(dfAFormValue);

            dfBFormValue = new TestObjectFormValue('dfB', ticket, valueMapper);
            dfBFormValue.value = 1;
            (dfAFormValue as any).dfName = 'dfB';
            dfFormValue.formValues.push(dfBFormValue);

            dfCFormValue = new TestObjectFormValue('dfC', ticket, valueMapper);
            dfCFormValue.value = 1;
            (dfAFormValue as any).dfName = 'dfC';
            dfFormValue.formValues.push(dfCFormValue);

            await (valueMapper as any).mapFormConfiguration();
        });

        after(() => {
            KIXObjectService.loadDynamicField = originalLoadDynamicField;
            valueMapper?.destroy();
        });

        it('Nothing should changed if only type is changed', async () => {
            await typeValue.setFormValue(2);
            expect(prioValue.value).equals(1);
            expect(stateValue.value).equals(1);
            expect(typeValue.value).equals(2);
        });

        it('Type value should be changed if only state is changed', async () => {
            await stateValue.setFormValue(2);
            expect(prioValue.value).equals(1);
            expect(stateValue.value).equals(2);
            expect(typeValue.value).equals(3);
        });

        it('State & Type value should be changed if priority is changed', async () => {
            await prioValue.setFormValue(2);
            expect(prioValue.value).equals(2);
            expect(stateValue.value).equals(3);
            expect(typeValue.value).equals(4);
        });

        it('Nothing should changed if only df C is changed', async () => {
            await dfCFormValue.setFormValue(2);
            expect(dfAFormValue.value).equals(1);
            expect(dfBFormValue.value).equals(1);
            expect(dfCFormValue.value).equals(2);
        });

        it('df C should be changed if only df B is changed', async () => {
            await dfBFormValue.setFormValue(2);
            expect(dfAFormValue.value).equals(1);
            expect(dfBFormValue.value).equals(2);
            expect(dfCFormValue.value).equals(3);
        });

        it('df B & df C value should be changed if df A is changed', async () => {
            await dfAFormValue.setFormValue(2);
            expect(dfAFormValue.value).equals(2);
            expect(dfBFormValue.value).equals(3);
            expect(dfCFormValue.value).equals(4);
        });
    });

    describe('Test circular references', () => {

        describe('Check valid form config', () => {
            const hasCircularRef = FormConfigurationUtil.hasDependencyCycle(createTestFormFieldsWithoutCircularReference());
            expect(hasCircularRef).false;
        });

        describe('Check form with circular references', () => {
            const hasCircularRef = FormConfigurationUtil.hasDependencyCycle(createTestFormFieldsWithCircularReference());
            expect(hasCircularRef).true;
        });

    });

});

function createTestTicket(): Ticket {
    const ticket = new Ticket();
    ticket.PriorityID = 1;
    ticket.StateID = 1;
    ticket.TypeID = 1;

    const dfAValue = new DynamicFieldValue();
    dfAValue.Name = 'dfA';

    const dfBValue = new DynamicFieldValue();
    dfAValue.Name = 'dfB';

    const dfCValue = new DynamicFieldValue();
    dfAValue.Name = 'dfC';
    ticket.DynamicFields = [dfAValue, dfBValue, dfCValue];

    return ticket;
}

function createTestForm(): FormConfiguration {
    const form = new FormConfiguration('', '', [], KIXObjectType.TICKET);
    const page = new FormPageConfiguration('', '');
    const group = new FormGroupConfiguration('', '');

    const prioField = new FormFieldConfiguration('prio', 'prio', TicketProperty.PRIORITY_ID, null);

    const stateField = new FormFieldConfiguration('state', 'state', TicketProperty.STATE_ID, null);
    stateField.fieldDependencies = [TicketProperty.PRIORITY_ID];

    const typeField = new FormFieldConfiguration('type', 'type', TicketProperty.TYPE_ID, null);
    typeField.fieldDependencies = [TicketProperty.STATE_ID];

    const dfAField = new FormFieldConfiguration('dfA', 'dfA', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfAField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfA')];

    const dfBField = new FormFieldConfiguration('dfB', 'dfB', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfBField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfB')];
    dfBField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfA`];

    const dfCField = new FormFieldConfiguration('dfC', 'dfC', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfCField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfC')];
    dfCField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfB`];

    group.formFields.push(prioField, stateField, typeField, dfAField, dfBField, dfCField);

    page.groups.push(group);
    form.pages.push(page);

    return form;
}

function createTestFormFieldsWithoutCircularReference(): FormFieldConfiguration[] {
    const prioField = new FormFieldConfiguration('prio', 'prio', TicketProperty.PRIORITY_ID, null);

    const stateField = new FormFieldConfiguration('state', 'state', TicketProperty.STATE_ID, null);
    stateField.fieldDependencies = [TicketProperty.PRIORITY_ID];

    const typeField = new FormFieldConfiguration('type', 'type', TicketProperty.TYPE_ID, null);
    typeField.fieldDependencies = [TicketProperty.STATE_ID];

    const dfAField = new FormFieldConfiguration('dfA', 'dfA', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfAField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfA')];

    const dfBField = new FormFieldConfiguration('dfB', 'dfB', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfBField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfB')];
    dfBField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfA`];

    const dfCField = new FormFieldConfiguration('dfC', 'dfC', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfCField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfC')];
    dfCField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfB`];

    return [prioField, stateField, typeField, dfAField, dfBField, dfCField];
}

function createTestFormFieldsWithCircularReference(): FormFieldConfiguration[] {
    const prioField = new FormFieldConfiguration('prio', 'prio', TicketProperty.PRIORITY_ID, null);
    prioField.fieldDependencies = [TicketProperty.STATE_ID];

    const stateField = new FormFieldConfiguration('state', 'state', TicketProperty.STATE_ID, null);
    stateField.fieldDependencies = [TicketProperty.PRIORITY_ID];

    const typeField = new FormFieldConfiguration('type', 'type', TicketProperty.TYPE_ID, null);
    typeField.fieldDependencies = [TicketProperty.STATE_ID];

    const dfAField = new FormFieldConfiguration('dfA', 'dfA', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfAField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfA')];

    const dfBField = new FormFieldConfiguration('dfB', 'dfB', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfBField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfB')];
    dfBField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfA`];

    const dfCField = new FormFieldConfiguration('dfC', 'dfC', KIXObjectProperty.DYNAMIC_FIELDS, null);
    dfCField.options = [new FormFieldOption(DynamicFormFieldOption.FIELD_NAME, 'dfC')];
    dfCField.fieldDependencies = [`${KIXObjectProperty.DYNAMIC_FIELDS}.dfC`];

    return [prioField, stateField, typeField, dfAField, dfBField, dfCField];
}

class TestObjectFormValue extends ObjectFormValue {

    public constructor(
        property: string,
        object: any,
        mapper: TicketObjectFormValueMapper
    ) {
        super(property, object, mapper, null);
    }

    public dependencyValueChanged(formValue: ObjectFormValue): void {
        this.value = this.value + 1;
    }

}