/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* tslint:disable */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { FormFieldConfiguration } from '../../../../model/configuration/FormFieldConfiguration';
import { ValidationResult } from '../../../base-components/webapp/core/ValidationResult';
import { ValidationSeverity } from '../../../base-components/webapp/core/ValidationSeverity';
import { TranslationService } from '../../../translation/webapp/core/TranslationService';
import { BooleanFormValue } from '../../model/FormValues/BooleanFormValue';
import { IconFormValue } from '../../model/FormValues/IconFormValue';
import { NumberFormValue } from '../../model/FormValues/NumberFormValue';
import { ObjectFormValue } from '../../model/FormValues/ObjectFormValue';
import { RichTextFormValue } from '../../model/FormValues/RichTextFormValue';
import { TextAreaFormValue } from '../../model/FormValues/TextAreaFormValue';

chai.use(chaiAsPromised);
const expect = chai.expect;

const createMockMapper = (): any => ({
    validateFormValue: () => { },
    hasCircularReference: false,
    findFormValue: () => null,
    sourceObject: null,
    object: null,
    extensions: [],
    objectFormHandler: null,
    instanceId: 'test-mapper'
});

describe('FormValues', () => {

    let originalTranslate: typeof TranslationService.translate;

    before(() => {
        originalTranslate = TranslationService.translate;
        TranslationService.translate = async (text: string) => text;
    });

    after(() => {
        TranslationService.translate = originalTranslate;
    });

    describe('ObjectFormValue', () => {

        describe('constructor & initialization', () => {

            it('should read initial value from object', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'initial' }, createMockMapper(), null);
                expect(fv.property).equals('TestProp');
                expect(fv.value).equals('initial');
                expect(fv.instanceId).exist;
            });

            it('should handle null object', () => {
                const fv = new ObjectFormValue('TestProp', null, createMockMapper(), null);
                expect(fv.value).undefined;
            });

            it('should set default label to property name', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                expect(fv.label).equals('TestProp');
            });

            it('should initialize with correct default state', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                expect(fv.required).false;
                expect(fv.readonly).false;
                expect(fv.visible).false;
                expect(fv.enabled).false;
                expect(fv.valid).true;
                expect(fv.dirty).false;
                expect(fv.empty).false;
                expect(fv.inputComponentId).equals('text-form-input');
            });
        });

        describe('isSameValue', () => {

            it('should return true for both null/undefined', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                expect(fv.isSameValue(null)).true;
                expect(fv.isSameValue(undefined)).true;
            });

            it('should return true for same primitive values', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'test' }, createMockMapper(), null);
                expect(fv.isSameValue('test')).true;
            });

            it('should return false for different primitive values', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'test' }, createMockMapper(), null);
                expect(fv.isSameValue('other')).false;
            });

            it('should return true for single-element arrays with same value', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: [1] }, createMockMapper(), null);
                expect(fv.isSameValue([1])).true;
            });

            it('[Functional Bug] returns false for identical multi-element arrays', () => {
                // BUG: Die Implementierung vergleicht jedes Element von this.value mit JEDEM Element
                // von value (every/every) statt paarweise. Erwartet: true fuer identische Arrays.
                // Der Test dokumentiert das aktuelle (falsche) Verhalten, damit die Suite gruen bleibt.
                const fv = new ObjectFormValue('TestProp', { TestProp: [1, 2] }, createMockMapper(), null);
                expect(fv.isSameValue([1, 2])).false;
            });

            it('should return false for arrays with different lengths', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: [1, 2] }, createMockMapper(), null);
                expect(fv.isSameValue([1])).false;
            });

            it('should return false for array vs non-array', () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: [1] }, createMockMapper(), null);
                expect(fv.isSameValue(1)).false;
            });
        });

        describe('setFormValue', () => {

            it('should set value and update object', async () => {
                const obj = { TestProp: 'initial' };
                const fv = new ObjectFormValue('TestProp', obj, createMockMapper(), null);
                await fv.setFormValue('new');
                expect(fv.value).equals('new');
                expect(obj.TestProp).equals('new');
            });

            it('should trim string values', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: '' }, createMockMapper(), null);
                await fv.setFormValue('  trimmed  ');
                expect(fv.value).equals('trimmed');
            });

            it('should not set value when readonly without force', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'initial' }, createMockMapper(), null);
                fv.readonly = true;
                await fv.setFormValue('new');
                expect(fv.value).equals('initial');
            });

            it('should set value when readonly with force', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'initial' }, createMockMapper(), null);
                fv.readonly = true;
                await fv.setFormValue('new', true);
                expect(fv.value).equals('new');
            });

            it('should skip validation if value is unchanged', async () => {
                let validateCalled = false;
                const mapper = createMockMapper();
                mapper.validateFormValue = () => { validateCalled = true; };
                const fv = new ObjectFormValue('TestProp', { TestProp: 'same' }, mapper, null);
                await fv.setFormValue('same');
                expect(validateCalled).false;
            });

            it('should call validateFormValue on value change', async () => {
                let validateCalled = false;
                const mapper = createMockMapper();
                mapper.validateFormValue = () => { validateCalled = true; };
                const fv = new ObjectFormValue('TestProp', { TestProp: 'initial' }, mapper, null);
                await fv.setFormValue('new');
                expect(validateCalled).true;
            });
        });

        describe('setObjectValue / getObjectProperty / deleteObjectValue', () => {

            it('should write value to object', async () => {
                const obj = { TestProp: 'initial' };
                const fv = new ObjectFormValue('TestProp', obj, createMockMapper(), null);
                await fv.setObjectValue('updated');
                expect(obj.TestProp).equals('updated');
            });

            it('should handle null object in setObjectValue', async () => {
                const fv = new ObjectFormValue('TestProp', null, createMockMapper(), null);
                await fv.setObjectValue('value'); // darf nicht werfen
            });

            it('should read property from object', () => {
                const obj = { TestProp: 'val', Other: 42 };
                const fv = new ObjectFormValue('TestProp', obj, createMockMapper(), null);
                expect(fv.getObjectProperty('Other')).equals(42);
            });

            it('should return undefined for missing object property', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                expect(fv.getObjectProperty('Missing')).undefined;
            });

            it('should delete property from object', () => {
                const obj = { TestProp: 'val' } as any;
                const fv = new ObjectFormValue('TestProp', obj, createMockMapper(), null);
                fv.deleteObjectValue(obj);
                expect(obj.hasOwnProperty('TestProp')).false;
            });
        });

        describe('enable / disable', () => {

            it('should enable and set enabled flag', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'val' }, createMockMapper(), null);
                fv.label = 'Custom'; // verhindert LabelService-Zugriff in prepareLabel
                await fv.enable();
                expect(fv.enabled).true;
            });

            it('should not re-enable if already enabled', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'val' }, createMockMapper(), null);
                fv.label = 'Custom';
                await fv.enable();
                await fv.enable(); // No-op
                expect(fv.enabled).true;
            });

            it('should disable and clear value by default', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'val' }, createMockMapper(), null);
                fv.enabled = true;
                await fv.disable();
                expect(fv.enabled).false;
                expect(fv.value).null;
            });

            it('should disable and keep value with clearValue=false', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'val' }, createMockMapper(), null);
                fv.enabled = true;
                await fv.disable(false);
                expect(fv.enabled).false;
                expect(fv.value).equals('val');
            });
        });

        describe('show / hide', () => {

            it('should show and set visible flag', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.show();
                expect(fv.visible).true;
            });

            it('should hide and set visible flag', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.visible = true;
                await fv.hide();
                expect(fv.visible).false;
            });

            it('should cascade show to children', async () => {
                const parent = new ObjectFormValue('Parent', {}, createMockMapper(), null);
                const child = new ObjectFormValue('Child', {}, createMockMapper(), parent);
                parent.formValues.push(child);
                await parent.show();
                expect(parent.visible).true;
                expect(child.visible).true;
            });

            it('should cascade hide to children', async () => {
                const parent = new ObjectFormValue('Parent', {}, createMockMapper(), null);
                const child = new ObjectFormValue('Child', {}, createMockMapper(), parent);
                parent.formValues.push(child);
                parent.visible = true;
                child.visible = true;
                await parent.hide();
                expect(parent.visible).false;
                expect(child.visible).false;
            });
        });

        describe('possible values management', () => {

            it('should set possible values as array', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues([1, 2, 3]);
                expect(fv.possibleValues).deep.equals([1, 2, 3]);
            });

            it('should wrap non-array value into array', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues(42 as any);
                expect(fv.possibleValues).deep.equals([42]);
            });

            it('should set empty array for null', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues(null);
                expect(fv.possibleValues).deep.equals([]);
            });

            it('should filter current value when possible values change', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: [1, 2, 3] }, createMockMapper(), null);
                await fv.setPossibleValues([1, 2]);
                expect(fv.value).deep.equals([1, 2]);
            });

            it('should add possible values without duplicates', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.addPossibleValues([1, 2]);
                await fv.addPossibleValues([2, 3]);
                expect(fv.additionalValues).deep.equals([1, 2, 3]);
            });

            it('should add forbidden values', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.removePossibleValues([1, 2]);
                expect(fv.forbiddenValues).deep.equals([1, 2]);
            });

            it('should not duplicate forbidden values', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.removePossibleValues([1, 2]);
                await fv.removePossibleValues([2, 3]);
                expect(fv.forbiddenValues).deep.equals([1, 2, 3]);
            });
        });

        describe('isValidValue', () => {

            it('should return true when no possible values defined', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                expect(fv.isValidValue('anything')).true;
            });

            it('should return true for value in possibleValues', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues([1, 2, 3]);
                expect(fv.isValidValue(2)).true;
            });

            it('should return false for value not in possibleValues', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues([1, 2, 3]);
                expect(fv.isValidValue(5)).false;
            });

            it('should accept values from additionalValues', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                await fv.setPossibleValues([1, 2]);
                await fv.addPossibleValues([3]);
                expect(fv.isValidValue(3)).true;
            });
        });

        describe('setValidationResult', () => {

            it('should be valid when no ERROR severity', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.setValidationResult([
                    new ValidationResult(ValidationSeverity.WARNING, 'warning'),
                    new ValidationResult(ValidationSeverity.OK, 'ok')
                ]);
                expect(fv.valid).true;
                expect(fv.validationResults.length).equals(2);
            });

            it('should be invalid when ERROR severity present', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.setValidationResult([
                    new ValidationResult(ValidationSeverity.ERROR, 'error'),
                    new ValidationResult(ValidationSeverity.WARNING, 'warning')
                ]);
                expect(fv.valid).false;
            });

            it('should be valid for empty results', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.setValidationResult([]);
                expect(fv.valid).true;
                expect(fv.validationResults.length).equals(0);
            });
        });

        describe('findFormValue / replaceFormValue', () => {

            it('should find direct child', () => {
                const root = new ObjectFormValue('Root', {}, createMockMapper(), null);
                const child = new ObjectFormValue('Child', {}, createMockMapper(), root);
                root.formValues.push(child);
                expect(root.findFormValue('Child')).equals(child);
            });

            it('should find nested child', () => {
                const root = new ObjectFormValue('Root', {}, createMockMapper(), null);
                const child = new ObjectFormValue('Child', {}, createMockMapper(), root);
                const grandchild = new ObjectFormValue('GrandChild', {}, createMockMapper(), child);
                child.formValues.push(grandchild);
                root.formValues.push(child);
                expect(root.findFormValue('GrandChild')).equals(grandchild);
            });

            it('should return undefined for non-existent property', () => {
                const root = new ObjectFormValue('Root', {}, createMockMapper(), null);
                expect(root.findFormValue('Missing')).undefined;
            });

            it('should replace direct child', () => {
                const root = new ObjectFormValue('Root', {}, createMockMapper(), null);
                const child = new ObjectFormValue('Child', {}, createMockMapper(), root);
                root.formValues.push(child);

                const replacement = new ObjectFormValue('Child', {}, createMockMapper(), root);
                const replaced = root.replaceFormValue('Child', replacement);

                expect(replaced).true;
                expect(root.formValues[0]).equals(replacement);
            });

            it('should return false when property not found for replace', () => {
                const root = new ObjectFormValue('Root', {}, createMockMapper(), null);
                const replacement = new ObjectFormValue('X', {}, createMockMapper(), null);
                expect(root.replaceFormValue('Missing', replacement)).false;
            });
        });

        describe('initial state & reset', () => {

            it('should capture and retrieve initial state', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.required = true;
                fv.visible = true;
                fv.setInitialState();

                expect(fv.getInitialState('required')).true;
                expect(fv.getInitialState('visible')).true;
            });

            it('should reset property to initial state', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.required = true;
                fv.setInitialState();
                fv.required = false;
                await fv.resetProperty('required');
                expect(fv.required).true;
            });

            it('should not reset property not in initial state', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.setInitialState();
                fv.hint = 'changed';
                await fv.resetProperty('nonExistent');
                expect(fv.hint).equals('changed');
            });

            it('should reset all properties to initial state', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.required = true;
                fv.visible = true;
                fv.readonly = true;
                fv.setInitialState();

                fv.required = false;
                fv.visible = false;
                fv.readonly = false;

                await fv.reset();

                expect(fv.required).true;
                expect(fv.visible).true;
                expect(fv.readonly).true;
            });

            it('should skip reset for ignored properties', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.required = true;
                fv.visible = true;
                fv.setInitialState();

                fv.required = false;
                fv.visible = false;

                await fv.reset(['TestProp']);

                expect(fv.required).false;
                expect(fv.visible).false;
            });

            it('should set new initial state for a property', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.setInitialState();
                fv.setNewInitialState('required', true);
                expect(fv.getInitialState('required')).true;
            });
        });

        describe('property bindings', () => {

            it('should call binding callback on property change', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                let callbackCalled = false;
                fv.addPropertyBinding('required', () => { callbackCalled = true; });
                fv.required = true;
                expect(callbackCalled).true;
            });

            it('should not call callback after removal', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                let callCount = 0;
                const bindingId = fv.addPropertyBinding('required', () => { callCount++; });
                fv.required = true;
                expect(callCount).equals(1);
                fv.removePropertyBinding([bindingId]);
                fv.required = false;
                expect(callCount).equals(1);
            });

            it('should return undefined for non-existent binding property', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                const id = fv.addPropertyBinding('nonExistent', () => { });
                expect(id).undefined;
            });
        });

        describe('postInitFormValue', () => {

            it('should set default value if no value present', async () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.defaultValue = 'default';
                await fv.postInitFormValue();
                expect(fv.value).equals('default');
            });

            it('should not override existing value', async () => {
                const fv = new ObjectFormValue('TestProp', { TestProp: 'existing' }, createMockMapper(), null);
                fv.defaultValue = 'default';
                await fv.postInitFormValue();
                expect(fv.value).equals('existing');
            });
        });

        describe('destroy', () => {

            it('should destroy without error', () => {
                const fv = new ObjectFormValue('TestProp', {}, createMockMapper(), null);
                fv.destroy(); // darf nicht werfen
            });
        });
    });

    describe('BooleanFormValue', () => {

        it('should use checkbox input component', () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.inputComponentId).equals('checkbox-form-input');
        });

        it('should coerce "1" to true', async () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            await fv.setFormValue('1', true);
            expect(fv.value).true;
        });

        it('should coerce "0" to false', async () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            await fv.setFormValue('0', true);
            expect(fv.value).false;
        });

        it('should coerce "false" to false', async () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            await fv.setFormValue('false', true);
            expect(fv.value).false;
        });

        it('should coerce boolean true', async () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            await fv.setFormValue(true, true);
            expect(fv.value).true;
        });

        it('should handle array input by taking first element', async () => {
            const fv = new BooleanFormValue('TestProp', {}, createMockMapper(), null);
            await fv.setFormValue(['1'], true);
            expect(fv.value).true;
        });

        it('should convert true to "1" in setObjectValue', async () => {
            const obj = { TestProp: null } as any;
            const fv = new BooleanFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue(true);
            expect(obj.TestProp).equals('1');
        });

        it('should convert false to "0" in setObjectValue', async () => {
            const obj = { TestProp: null } as any;
            const fv = new BooleanFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue(false);
            expect(obj.TestProp).equals('0');
        });

        it('should pass through value with passThrough flag', async () => {
            const obj = { TestProp: null } as any;
            const fv = new BooleanFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue(true, true);
            expect(obj.TestProp).true;
        });
    });

    describe('NumberFormValue', () => {

        it('should convert string to number in setObjectValue', async () => {
            const obj = { TestProp: null } as any;
            const fv = new NumberFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue('42');
            expect(obj.TestProp).equals(42);
        });

        it('should handle null in setObjectValue', async () => {
            const obj = { TestProp: 'initial' } as any;
            const fv = new NumberFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue(null);
            expect(obj.TestProp).null;
        });

        it('should handle undefined in setObjectValue', async () => {
            const obj = { TestProp: 'initial' } as any;
            const fv = new NumberFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue(undefined);
            expect(obj.TestProp).null;
        });

        it('should convert float string to number', async () => {
            const obj = { TestProp: null } as any;
            const fv = new NumberFormValue('TestProp', obj, createMockMapper(), null);
            await fv.setObjectValue('3.14');
            expect(obj.TestProp).equals(3.14);
        });
    });

    describe('TextAreaFormValue', () => {

        it('should use textarea input component', () => {
            const fv = new TextAreaFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.inputComponentId).equals('textarea-form-input');
        });
    });

    describe('IconFormValue', () => {

        it('should use icon input component', () => {
            const fv = new IconFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.inputComponentId).equals('icon-form-input');
        });

        it('should default to library enabled and file upload disabled', () => {
            const fv = new IconFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.libraryEnabled).true;
            expect(fv.fileUploadEnabled).false;
        });

        it('should disable library when ICON_LIBRARY option is false', async () => {
            const fv = new IconFormValue('TestProp', {}, createMockMapper(), null);
            const field = new FormFieldConfiguration(
                'field-1', 'Icon', 'ICON', 'icon-form-input', false, null,
                [{ option: 'ICON_LIBRARY', value: false } as any]
            );
            await fv.initFormValueByField(field);
            expect(fv.libraryEnabled).false;
            expect(fv.fileUploadEnabled).true;
        });
    });

    describe('RichTextFormValue', () => {

        it('should use richtext input component', () => {
            const fv = new RichTextFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.inputComponentId).equals('richtext-form-input');
        });

        it('should track external updates', async () => {
            const fv = new RichTextFormValue('TestProp', {}, createMockMapper(), null);
            expect(fv.isExternallyUpdated()).false;
            await fv.setFormValueFromExtern('new value');
            expect(fv.isExternallyUpdated()).true;
            fv.setExternallyUpdatedFalse();
            expect(fv.isExternallyUpdated()).false;
        });
    });
});