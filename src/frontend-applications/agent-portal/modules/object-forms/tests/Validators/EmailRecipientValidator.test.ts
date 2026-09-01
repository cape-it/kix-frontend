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
import { EmailRecipientValidator } from '../../../ticket/webapp/core/form/form-values/validators/EmailRecipientValidator';
import { ValidationResult } from '../../../base-components/webapp/core/ValidationResult';
import { ValidationSeverity } from '../../../base-components/webapp/core/ValidationSeverity';
import { SystemAddressService } from '../../../system-address/webapp/core';
import { RecipientFormValue } from '../../../ticket/webapp/core/form/form-values/RecipientFormValue';
import { ObjectFormValue } from '../../model/FormValues/ObjectFormValue';
import { ContactService } from '../../../customer/webapp/core/ContactService';
import { Contact } from '../../../customer/model/Contact';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('EmailRecipientValidator', () => {

    describe('Parse Email Addresses', () => {

        let validator: EmailRecipientTestValidator;

        before(() => {
            validator = new EmailRecipientTestValidator();
        });

        it('Should parse a single simple email address', () => {
            const addresses = validator.parseAddresses('info@test.com');
            expect(addresses).not.undefined;
            expect(addresses.length).equals(1);
            expect(addresses[0]).equals('info@test.com');
        });

        it('Should parse a multiple simple email addresses', () => {
            const addresses = validator.parseAddresses('info@test.com,test@nomail.com,system@support.org');
            expect(addresses).not.undefined;
            expect(addresses.length).equals(3);
            expect(addresses[0]).equals('info@test.com');
            expect(addresses[1]).equals('test@nomail.com');
            expect(addresses[2]).equals('system@support.org');
        });

        it('Should parse a single email address with real name', () => {
            const addresses = validator.parseAddresses('Peter Tester <peter.tester@company.com>');
            expect(addresses).not.undefined;
            expect(addresses.length).equals(1);
            expect(addresses[0]).equals('"Peter Tester" <peter.tester@company.com>');
        });

        it('Should parse a mutiple email addresses with real name and without', () => {
            const addresses = validator.parseAddresses('info@test.com,Katrin Testerin <katrin.testerin@company.com>,test@nomail.com,Peter Tester <peter.tester@company.com>');
            expect(addresses).not.undefined;
            expect(addresses.length).equals(4);
            expect(addresses[0]).equals('info@test.com');
            expect(addresses[1]).equals('"Katrin Testerin" <katrin.testerin@company.com>');
            expect(addresses[2]).equals('test@nomail.com');
            expect(addresses[3]).equals('"Peter Tester" <peter.tester@company.com>');
        });

        it('Should deliver the original mail address if parsing fail.', () => {
            const addresses = validator.parseAddresses('info@no\\domain');
            expect(addresses).not.undefined;
            expect(addresses.length).equals(1);
            expect(addresses[0]).equals('info@no\\domain');
        });
    });

    describe('Check Email', () => {

        let validator: EmailRecipientTestValidator;

        before(() => {
            validator = new EmailRecipientTestValidator();
        });

        it('Should result validation OK if empty value (array) is given', async () => {
            const result = await validator.checkEmail([]);
            expect(result).not.undefined;
            expect(result.severity).equals(ValidationSeverity.OK);
        });

        it('Should result validation OK if no value (null) is given', async () => {
            const result = await validator.checkEmail(null);
            expect(result).not.undefined;
            expect(result.severity).equals(ValidationSeverity.OK);
        });

        it('Should result validation ERROR if invalid mail address is given', async () => {
            const result = await validator.checkEmail(['info@no\\domain']);
            expect(result).not.undefined;
            expect(result.severity).equals(ValidationSeverity.ERROR);
        });

        describe('Check against SystemAddressService', () => {

            let originalIsSystemAddress;

            before(() => {
                originalIsSystemAddress = SystemAddressService.getInstance().isSystemAddress;
                SystemAddressService.getInstance().isSystemAddress = async (mail: string): Promise<boolean> => {
                    return mail === 'system@address.com';
                }
            });

            after(() => {
                SystemAddressService.getInstance().isSystemAddress = originalIsSystemAddress;
            });

            it('Should result validation ERROR if the mail address is a system address', async () => {
                const result = await validator.checkEmail(['system@address.com']);
                expect(result).not.undefined;
                expect(result.severity).equals(ValidationSeverity.ERROR);
            });

            it('Should result validation OK if the mail address is not a system address', async () => {
                const result = await validator.checkEmail(['no-system@address.com']);
                expect(result).not.undefined;
                expect(result.severity).equals(ValidationSeverity.OK);
            });

        });
    });

    describe('FormValue Validation', () => {

        let validator: EmailRecipientTestValidator;
        let formValue: RecipientFormValue;
        let originalIsSystemAddress;
        let originalGetContactById;

        before(() => {
            validator = new EmailRecipientTestValidator();
            formValue = new RecipientFormValue('Contact', {}, null, null);

            originalIsSystemAddress = SystemAddressService.getInstance().isSystemAddress;
            SystemAddressService.getInstance().isSystemAddress = async (mail: string): Promise<boolean> => {
                return mail === 'system@address.com';
            }

            originalGetContactById = ContactService.getInstance().getContactById;
            ContactService.getInstance().getContactById = async (id: number): Promise<Contact> => {
                const contact = new Contact();
                contact.Email = Number(id) === 1 ? 'info@contact.com' : 'info@co\\ntact.com';
                return contact;
            }
        });

        after(() => {
            SystemAddressService.getInstance().isSystemAddress = originalIsSystemAddress;
            ContactService.getInstance().getContactById = originalGetContactById;
        });

        it('Should not validate if the form value is not RecipientFormValue', async () => {
            const result = await validator.validate(new ObjectFormValue('test', {}, null, null));
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should not validate if the form value has no value (empty array)', async () => {
            formValue.value = [];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should not validate if the form value has no value (null)', async () => {
            formValue.value = null;
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should not validate if the configuration mode is enabled', async () => {
            const mapper = { objectFormHandler: { configurationMode: true } };
            const result = await validator.validate(new RecipientFormValue('test', {}, mapper as any, null));
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate a single simple mail address with no ERROR.', async () => {
            formValue.value = ['info@system.org'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate multiple simple mail addresses with no ERROR.', async () => {
            formValue.value = ['info@system.org', 'test@nomail.com', 'max.tester@company.org'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate multiple mail addresses (incl. realnames) with no ERROR.', async () => {
            formValue.value = ['info@system.org', 'Peter Tester <peter.tester@system.org>', 'test@nomail.com', 'max.tester@company.org', 'Katrin Testerin <katrin.testerin@company.org>'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate multiple mail addresses (incl. realnames) with ERROR for invalid addresses.', async () => {
            formValue.value = ['info@system.org', 'Peter Tester <peter.tester@system.org>', 'test@no\\mail.com', 'max.tester@company.org', 'Katrin Testerin <katrin.testerin@company.org>'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(1);
        });

        it('Should validate multiple mail addresses (incl. realnames) with ERROR for multiple invalid addresses.', async () => {
            formValue.value = ['info@system.org', 'Peter Tester <peter.tester@system.org>', 'test@no\\mail.com', 'max.tester@com\\pany.org', 'Katrin Testerin <katrin.testerin@company.org>'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(1);
        });

        it('Should validate a valid contact mail addresses with OK.', async () => {
            formValue.value = ['1'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate a valid contact mail addresses and others with OK.', async () => {
            formValue.value = ['info@system.org', 'test@nomail.com', '1', 'max.tester@company.org'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(0);
        });

        it('Should validate a invalid contact mail addresses with ERROR.', async () => {
            formValue.value = ['2'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(1);
        });

        it('Should validate a invalid contact mail addresses and others with ERROR.', async () => {
            formValue.value = ['info@system.org', 'test@nomail.com', '2', 'max.tester@company.org'];
            const result = await validator.validate(formValue);
            expect(result).not.undefined;
            expect(result.length).equals(1);
        });
    });

});

class EmailRecipientTestValidator extends EmailRecipientValidator {

    public checkEmail(value: string[]): Promise<ValidationResult> {
        return super.checkEmail(value);
    }

    public parseAddresses(value: string): string[] {
        return super.parseAddresses(value);
    }

}