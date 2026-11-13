/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

// tslint:disable
import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { ObjectFormValue } from '../model/FormValues/ObjectFormValue';
import { TestFormObject, TestObjectValueMapper } from './MockData';
import { FormConfiguration } from '../../../model/configuration/FormConfiguration';
import { FormPageConfiguration } from '../../../model/configuration/FormPageConfiguration';
import { KIXObjectProperty } from '../../../model/kix/KIXObjectProperty';
import { ValidationResult } from '../../base-components/webapp/core/ValidationResult';
import { ValidationSeverity } from '../../base-components/webapp/core/ValidationSeverity';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('ObjectFormValueMapper', () => {

    describe('Map the object properties to form values', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should have form values for each property', () => {
            const formValues = (objectValueMapper as any).formValues as ObjectFormValue[];
            expect(formValues).exist;
            expect(formValues).an('array');

            const property1 = objectValueMapper.findFormValue('testProperty1');
            expect(property1).exist;

            const property2 = objectValueMapper.findFormValue('testProperty2');
            expect(property2).exist;

            const property3 = objectValueMapper.findFormValue('testProperty3');
            expect(property3).exist;

            const property4 = objectValueMapper.findFormValue('testProperty4');
            expect(property4).exist;

            const property5 = objectValueMapper.findFormValue('testProperty5');
            expect(property5).exist;
        });

    });

    describe('Get field order based on layout', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            const form = new FormConfiguration('test-form', 'test-form', null, null);
            form.formLayout = formLayout;
            form.pages = pages as FormPageConfiguration[];
            objectValueMapper['form'] = form;
            objectValueMapper.rememberFieldOrderByLayout();
        });

        it('should return correct field order', () => {
            const fieldOrder = objectValueMapper.getFieldOrderByLayout();
            expect(fieldOrder).exist;
            expect(fieldOrder).an('array');
            expect(fieldOrder.length).equals(11);

            if (fieldOrder.length === 11) {
                expect(fieldOrder[0].fieldId).equals('p1g5f1');
                expect(fieldOrder[1].fieldId).equals('p1g3f2');
                expect(fieldOrder[2].fieldId).equals('p1g3f1');
                expect(fieldOrder[3].fieldId).equals('p1g4f2');
                expect(fieldOrder[4].fieldId).equals('p1g4f1');
                expect(fieldOrder[5].fieldId).equals('p1g4f3');
                expect(fieldOrder[6].fieldId).equals('p1g4f4');
                expect(fieldOrder[7].fieldId).equals('p1g2f1');
                expect(fieldOrder[8].fieldId).equals('p1g2f2');
                expect(fieldOrder[9].fieldId).equals('p1g1f1');
                expect(fieldOrder[10].fieldId).equals('p2g1f1');
            }
        });

    });

    // ==================== Extended Tests ====================

    describe('findFormValue', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should find a top-level form value by property', () => {
            const formValue = objectValueMapper.findFormValue('testProperty1');
            expect(formValue).exist;
            expect(formValue.property).equals('testProperty1');
        });

        it('should return undefined for a non-existing property', () => {
            const formValue = objectValueMapper.findFormValue('nonExistingProperty');
            expect(formValue).undefined;
        });

        it('should find the DynamicFields form value', () => {
            const formValue = objectValueMapper.findFormValue(KIXObjectProperty.DYNAMIC_FIELDS);
            expect(formValue).exist;
            expect(formValue.property).equals(KIXObjectProperty.DYNAMIC_FIELDS);
        });

        it('should find a nested form value via parent', () => {
            const parent = objectValueMapper.findFormValue('testProperty1');
            const child = new ObjectFormValue('nestedProperty', null, objectValueMapper, parent);
            parent.formValues.push(child);

            const found = objectValueMapper.findFormValue('nestedProperty');
            expect(found).exist;
            expect(found.property).equals('nestedProperty');
        });

    });

    describe('addFormValue', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should add a form value to the list', () => {
            const countBefore = (objectValueMapper as any).formValues.length;
            const newFormValue = new ObjectFormValue('addedProperty', null, objectValueMapper, null);

            objectValueMapper.addFormValue(newFormValue);

            const countAfter = (objectValueMapper as any).formValues.length;
            expect(countAfter).equals(countBefore + 1);
            expect(objectValueMapper.findFormValue('addedProperty')).equals(newFormValue);
        });

    });

    describe('getFormValues', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return all form values when no pageId or groupId is given', () => {
            const formValues = objectValueMapper.getFormValues();
            expect(formValues).an('array');
            expect(formValues.length).greaterThan(0);
        });

        it('should return an empty array when no form is set and pageId is given', () => {
            const formValues = objectValueMapper.getFormValues('unknown-page');
            expect(formValues).an('array');
            expect(formValues.length).equals(0);
        });

    });

    describe('setFormConfiguration', () => {

        const objectValueMapper = new TestObjectValueMapper();

        it('should set the form configuration', () => {
            const form = new FormConfiguration('test-form', 'test-form', null, null);
            objectValueMapper.setFormConfiguration(form);

            expect((objectValueMapper as any).form).equals(form);
        });

    });

    describe('getValidationResults', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return an empty array when no validation results exist', () => {
            const results = objectValueMapper.getValidationResults();
            expect(results).an('array');
            expect(results.length).equals(0);
        });

        it('should collect validation results from form values', () => {
            const formValue = objectValueMapper.findFormValue('testProperty1');
            const validationResult = new ValidationResult(
                ValidationSeverity.ERROR, 'Value is invalid',
            );
            formValue.setValidationResult([validationResult]);

            const results = objectValueMapper.getValidationResults();
            expect(results).an('array');
            expect(results.length).equals(1);
            expect(results[0].severity).equals(ValidationSeverity.ERROR);
        });

    });

    describe('getInvalidFormValues', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return an empty array when all form values are valid', () => {
            const invalidValues = objectValueMapper.getInvalidFormValues();
            expect(invalidValues).an('array');
            expect(invalidValues.length).equals(0);
        });

    });

    describe('replaceFormValue', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should replace a top-level form value', () => {
            const original = objectValueMapper.findFormValue('testProperty1');
            const replacement = new ObjectFormValue('testProperty1', null, objectValueMapper, null);

            const replaced = objectValueMapper.replaceFormValue('testProperty1', replacement);

            expect(replaced).true;
            expect(objectValueMapper.findFormValue('testProperty1')).equals(replacement);
        });

        it('should replace a nested form value', () => {
            const parent = objectValueMapper.findFormValue('testProperty2');
            const child = new ObjectFormValue('nestedReplace', null, objectValueMapper, parent);
            parent.formValues.push(child);

            const replacement = new ObjectFormValue('nestedReplace', null, objectValueMapper, parent);
            const replaced = objectValueMapper.replaceFormValue('nestedReplace', replacement);

            expect(replaced).true;
            expect(parent.findFormValue('nestedReplace')).equals(replacement);
        });

        it('should return false when the property is not found', () => {
            const replacement = new ObjectFormValue('unknownProperty', null, objectValueMapper, null);
            const replaced = objectValueMapper.replaceFormValue('unknownProperty', replacement);

            expect(replaced).false;
        });

    });

    describe('canSetDefaultValueForConfig', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return true when no extensions are registered', () => {
            const formValue = objectValueMapper.findFormValue('testProperty1');
            expect(objectValueMapper.canSetDefaultValueForConfig(formValue)).true;
        });

    });

    describe('getAdditionalSwitchOption', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return an empty array when no extensions are registered', async () => {
            const options = await objectValueMapper.getAdditionalSwitchOption('testProperty1');
            expect(options).an('array');
            expect(options.length).equals(0);
        });

    });

    describe('getDynamicFieldFormValue', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return the DynamicFields form value', async () => {
            const dfFormValue = await objectValueMapper.getDynamicFieldFormValue('testDF');
            expect(dfFormValue).exist;
            expect(dfFormValue.property).equals(KIXObjectProperty.DYNAMIC_FIELDS);
        });

    });

    describe('destroy', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should clear form values and form after destroy', () => {
            const formValuesBefore = (objectValueMapper as any).formValues.length;
            expect(formValuesBefore).greaterThan(0);

            objectValueMapper.destroy();

            expect((objectValueMapper as any).formValues).an('array');
            expect((objectValueMapper as any).formValues.length).equals(0);
            expect((objectValueMapper as any).form).null;
            expect((objectValueMapper as any).extensions).null;
            expect((objectValueMapper as any).formFieldOrder).an('array');
            expect((objectValueMapper as any).formFieldOrder.length).equals(0);
        });

    });

    describe('getNotConfiguredFormValues', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return form values that are not in the form configuration', () => {
            const form = new FormConfiguration('test-form', 'test-form', null, null);
            form.pages = [];
            objectValueMapper.setFormConfiguration(form);

            const notConfigured = objectValueMapper.getNotConfiguredFormValues();
            expect(notConfigured).an('array');
            expect(notConfigured.length).greaterThan(0);
        });

        it('should exclude form values that are in the form configuration', () => {
            const form = new FormConfiguration('test-form', 'test-form', null, null);
            form.pages = [
                {
                    id: 'p1',
                    name: 'Page 1',
                    groups: [
                        {
                            id: 'p1g1',
                            name: 'Group 1',
                            formFields: [
                                { id: 'fv-1', instanceId: 'fv-1', label: 'Field 1', property: 'testProperty1' }
                            ]
                        }
                    ]
                }
            ] as FormPageConfiguration[];
            objectValueMapper.setFormConfiguration(form);

            const formValue1 = objectValueMapper.findFormValue('testProperty1');
            formValue1.fieldId = 'fv-1';

            const notConfigured = objectValueMapper.getNotConfiguredFormValues();
            const containsProperty1 = notConfigured.some((fv) => fv.property === 'testProperty1');
            expect(containsProperty1).false;
        });

    });

    describe('hasCircularReference', () => {

        const objectValueMapper = new TestObjectValueMapper();

        before(async () => {
            await objectValueMapper.mapFormValues(new TestFormObject());
        });

        it('should return false when no form is set', () => {
            expect(objectValueMapper.hasCircularReference).false;
        });

    });

});

const formLayout = {
    fields: [],
    fontSize: null,
    groupLayout: [
        {
            colLG: 12,
            colMD: 12,
            colSM: 12,
            fieldLayout: [
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g1f1"
                }
            ],
            groupId: "p1g1",
            rowLayout: []
        },
        {
            colLG: 12,
            colMD: 12,
            colSM: 12,
            fieldLayout: [
                {
                    colLG: 6,
                    colMD: 6,
                    colSM: 6,
                    fieldId: "p1g2f1"
                },
                {
                    colLG: 6,
                    colMD: 6,
                    colSM: 6,
                    fieldId: "p1g2f2"
                }
            ],
            groupId: "p1g2",
            rowLayout: []
        },
        {
            colLG: 8,
            colMD: 8,
            colSM: 8,
            fieldLayout: [
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g3f1"
                },
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g3f2"
                }
            ],
            groupId: "p1g3",
            rowLayout: [
                [
                    {
                        colLG: 12,
                        formObjectIds: [
                            "p1g3f2",
                            "p1g3f1"
                        ]
                    }
                ]
            ]
        },
        {
            colLG: 12,
            colMD: 12,
            colSM: 12,
            fieldLayout: [
                {
                    colLG: 6,
                    colMD: 6,
                    colSM: 6,
                    fieldId: "p1g4f1"
                },
                {
                    colLG: 6,
                    colMD: 6,
                    colSM: 6,
                    fieldId: "p1g4f2"
                },
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g4f3"
                },
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g4f4"
                }
            ],
            groupId: "p1g4",
            rowLayout: [
                [
                    {
                        colLG: 8,
                        formObjectIds: [
                            "p1g4f2",
                            "p1g4f1"
                        ]
                    }
                ],
                [
                    {
                        colLG: 4,
                        formObjectIds: [
                            "p1g4f3"
                        ]
                    }
                ]
            ]
        },
        {
            colLG: 12,
            colMD: 12,
            colSM: 12,
            fieldLayout: [
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p2g1f1"
                }
            ],
            groupId: "p2g1",
            rowLayout: []
        },
        {
            colLG: 4,
            colMD: 4,
            colSM: 4,
            fieldLayout: [
                {
                    colLG: 12,
                    colMD: 12,
                    colSM: 12,
                    fieldId: "p1g5f1"
                }
            ],
            groupId: "p1g5",
            rowLayout: []
        }
    ],
    rowLayout: [
        {
            pageId: "p1",
            rows: [
                [
                    {
                        colLG: 8,
                        formObjectIds: [
                            "p1g5",
                            "p1g3"
                        ]
                    },
                    {
                        colLG: 4,
                        formObjectIds: [
                            "p1g4"
                        ]
                    }
                ],
                [
                    {
                        formObjectIds: [
                            "p1g2"
                        ]
                    }
                ]
            ]
        },
        {
            pageId: "p2",
            rows: []
        }
    ]
};

const pages = [
    {
        id: "p1",
        name: "Page 1",
        groups: [
            {
                id: "p1g1",
                name: "Page 1 Group 1",
                formFields: [
                    {
                        id: "p1g1f1",
                        instanceId: "p1g1f1",
                        label: "Page1 Group1 Field1",
                        property: "p1g1f1"
                    }
                ]
            },
            {
                id: "p1g2",
                name: "Page 1 Group 2",
                formFields: [
                    {
                        id: "p1g2f1",
                        instanceId: "p1g2f1",
                        label: "Page1 Group2 Field1",
                        property: "p1g2f1"
                    },
                    {
                        id: "p1g2f2",
                        instanceId: "p1g2f2",
                        label: "Page1 Group2 Field2",
                        property: "p1g2f2"
                    }
                ]
            },
            {
                id: "p1g3",
                name: "Page 1 Group 3",
                formFields: [
                    {
                        id: "p1g3f1",
                        instanceId: "p1g3f1",
                        label: "Page1 Group3 Field1",
                        property: "p1g3f1"
                    },
                    {
                        id: "p1g3f2",
                        instanceId: "p1g3f2",
                        label: "Page1 Group3 Field2",
                        property: "p1g3f2"
                    }
                ]
            },
            {
                id: "p1g4",
                name: "Page 1 Group 4",
                formFields: [
                    {
                        id: "p1g4f1",
                        instanceId: "p1g4f1",
                        label: "Page1 Group4 Field1",
                        property: "p1g4f1"
                    },
                    {
                        id: "p1g4f2",
                        instanceId: "p1g4f2",
                        label: "Page1 Group4 Field2",
                        property: "p1g4f2"
                    },
                    {
                        id: "p1g4f3",
                        instanceId: "p1g4f3",
                        label: "Page1 Group4 Field3",
                        property: "p1g4f3"
                    },
                    {
                        id: "p1g4f4",
                        instanceId: "p1g4f4",
                        label: "Page1 Group4 Field4",
                        property: "p1g4f4"
                    }
                ]
            },
            {
                id: "p1g5",
                name: "Page 1 Group 5",
                formFields: [
                    {
                        id: "p1g5f1",
                        instanceId: "p1g5f1",
                        label: "Page1 Group5 Field1",
                        property: "p1g5f1"
                    }
                ]
            },
        ]
    },
    {
        id: "p2",
        name: "Page 2",
        groups: [
            {
                id: "p2g1",
                name: "Page 2 Group 1",
                formFields: [
                    {
                        id: "p2g1f1",
                        instanceId: "p2g1f1",
                        label: "Page2 Group1 Field1",
                        property: "p2g1f1"
                    }
                ]
            }
        ]
    }
];