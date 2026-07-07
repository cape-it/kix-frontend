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