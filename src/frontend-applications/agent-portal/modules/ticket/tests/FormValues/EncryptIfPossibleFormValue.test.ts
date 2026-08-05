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
import { TestObjectValueMapper } from '../../../object-forms/tests/MockData';
import { EncryptIfPossibleFormValue } from '../../webapp/core/form/form-values/EncryptIfPossibleFormValue';
import { Article } from '../../model/Article';
import { ArticleProperty } from '../../model/ArticleProperty';
import { FormContext } from '../../../../model/configuration/FormContext';
import { Ticket } from '../../model/Ticket';
import { FormValueProperty } from '../../../object-forms/model/FormValueProperty';
import { ObjectFormValue } from '../../../object-forms/model/FormValues/ObjectFormValue';
import { Context } from '../../../../model/Context';
import { EditTicketDialogContext } from '../../webapp/core';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('EncryptIfPossibleFormValue', () => {

    describe('Init form value', () => {

        let formValue: EncryptIfPossibleFormValue;

        before(async () => {
            const objectFormValueMapper = new TestObjectValueMapper();
            const article = new Article();

            formValue = new EncryptIfPossibleFormValue(ArticleProperty.ENCRYPT_IF_POSSIBLE, article, objectFormValueMapper, null);

            await formValue.initFormValue();
            await formValue.postInitFormValue();
        });

        it('value should be disabled', () => {
            // no recipient is set, encription not possible
            expect(formValue.enabled).false;
        });

        it('relevant properties should be set', () => {
            expect(formValue['relevantArticleEmailProperties']).an('array');
            expect(formValue['relevantArticleEmailProperties'].length).equals(3);
            expect(formValue['relevantArticleEmailProperties']).to.include(ArticleProperty.TO);
            expect(formValue['relevantArticleEmailProperties']).to.include(ArticleProperty.CC);
            expect(formValue['relevantArticleEmailProperties']).to.include(ArticleProperty.BCC);
        });

    });

    describe('Check enable state on object changes in EDIT dialog', () => {

        let formValue: EncryptIfPossibleFormValue;
        let article: Article;
        let expected: boolean;

        before(async () => {
            const objectFormValueMapper = new TestObjectValueMapper();
            objectFormValueMapper.formContext = FormContext.EDIT;
            article = new Article();
            article.ChannelID = 2;
            const ticket = new Ticket();
            article.ticket = ticket;

            formValue = new EncryptIfPossibleFormValue(ArticleProperty.ENCRYPT_IF_POSSIBLE, article, objectFormValueMapper, null);

            await formValue.initFormValue();
            await formValue.postInitFormValue();

            formValue.addPropertyBinding(
                FormValueProperty.ENABLED, (formValue: ObjectFormValue) => {
                    expect(formValue.enabled).equals(expected);
                }
            );
        });

        afterEach(async () => {
            article.To = null;
            article.Cc = null;
            article.Bcc = null;
            article.ChannelID = 2;
            article.ticket.ContactID = null;
        });

        // value should only be enabled if just one recipient is set and channel is email, contact field should NOT count
        it('set one recipient', async () => {
            article.To = 'first@contact.com';
            expected = true;
        });

        it('set one recipient but note', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.ChannelID = 1;
            expected = false;
        });

        it('set two recipient', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.To = 'first@contact.com,second@contact.com';
            expected = false;
        });

        it('set two recipient (two properties)', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.Cc = 'second@contact.com';
            expected = false;
        });

        it('set one recipient (other property)', async () => {
            article.Cc = 'first@contact.com';
            expected = true;
        });

        it('enable, but no recipient is set', async () => {
            await formValue.enable();
            expected = false;
        });

        it('enable, one recipient is set', async () => {
            article.To = 'first@contact.com';
            await formValue.enable();
            expected = true;
        });

        it('enable, one recipient is set but note', async () => {
            article.ChannelID = 1;
            article.To = 'first@contact.com';
            await formValue.enable();
            expected = false;
        });

        it('check if ticket contact has impact', async () => {
            article.ticket.ContactID = 123; // ony counts in new context
            expected = false;
        });

        it('check if ticket contact has impact (additional recipient in cc)', async () => {
            article.ticket.ContactID = 123; // ony counts in new context
            article.Cc = 'second@contact.com';
            expected = true;
        });

    });

    describe('Check enable state on object changes in NEW dialog', () => {

        let formValue: EncryptIfPossibleFormValue;
        let article: Article;
        let expected: boolean;

        before(async () => {
            const objectFormValueMapper = new TestObjectValueMapper();
            objectFormValueMapper.formContext = FormContext.NEW;
            article = new Article();
            article.ChannelID = 2;
            const ticket = new Ticket();
            article.ticket = ticket;

            formValue = new EncryptIfPossibleFormValue(ArticleProperty.ENCRYPT_IF_POSSIBLE, article, objectFormValueMapper, null);

            await formValue.initFormValue();
            await formValue.postInitFormValue();

            formValue.addPropertyBinding(
                FormValueProperty.ENABLED, (formValue: ObjectFormValue) => {
                    expect(formValue.enabled).equals(expected);
                }
            );
        });

        afterEach(() => {
            article.To = null;
            article.Cc = null;
            article.Bcc = null;
            article.ChannelID = 2;
            article.ticket.ContactID = null;
        });

        // value should only be enabled if just one recipient is set and channel is email, contact field should count
        // same results like in EDIT (except contact checks)
        it('set one recipient', async () => {
            article.To = 'first@contact.com';
            expected = true;
        });

        it('set one recipient but note', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.ChannelID = 1;
            expected = false;
        });

        it('set two recipient', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.To = 'first@contact.com,second@contact.com';
            expected = false;
        });

        it('set two recipient (two properties)', async () => {
            article.To = 'first@contact.com';
            expected = true;
            article.Cc = 'second@contact.com';
            expected = false;
        });

        it('set one recipient (other property)', async () => {
            article.Cc = 'first@contact.com';
            expected = true;
        });

        it('enable, but no recipient is set', async () => {
            await formValue.enable();
            expected = false;
        });

        it('enable, one recipient is set', async () => {
            article.To = 'first@contact.com';
            await formValue.enable();
            expected = true;
        });

        it('enable, one recipient is set but note', async () => {
            article.ChannelID = 1;
            article.To = 'first@contact.com';
            await formValue.enable();
            expected = false;
        });

        // this time it should count (NEW)
        it('check if ticket contact has impact', async () => {
            article.ticket.ContactID = 123; // should count
            expected = true;
        });

        it('check if ticket contact has impact (additional recipient in cc)', async () => {
            article.ticket.ContactID = 123; // should count
            article.Cc = 'second@contact.com';
            expected = false;
        });

        it('check if ticket contact has impact if note is used', async () => {
            article.ChannelID = 1;
            article.ticket.ContactID = 123;
            expected = false;
        });

    });


    describe('Check enable state on object changes in ARTICLE EDIT dialog', () => {

        let formValue: EncryptIfPossibleFormValue;
        let article: Article;
        let expected: boolean;

        before(async () => {
            const objectFormValueMapper = new TestObjectValueMapper();
            objectFormValueMapper.formContext = FormContext.EDIT;
            article = new Article();
            article.ChannelID = 2;
            const ticket = new Ticket();
            article.ticket = ticket;

            formValue = new EncryptIfPossibleFormValue(ArticleProperty.ENCRYPT_IF_POSSIBLE, article, objectFormValueMapper, null);

            await formValue.initFormValue();
            await formValue.postInitFormValue();

            formValue.addPropertyBinding(
                FormValueProperty.ENABLED, (formValue: ObjectFormValue) => {
                    expect(formValue.enabled).equals(expected);
                }
            );

            const context = new EditTicketDialogContext(undefined);
            context.setAdditionalInformation('ARTICLE_UPDATE_ID', 1);
            formValue['context'] = context;
        });

        afterEach(async () => {
            article.To = null;
            article.Cc = null;
            article.Bcc = null;
            article.ChannelID = 2;
            article.ticket.ContactID = null;
        });

        // value should should always be diabled (not allowed in article edit) => true test from before should now return false
        it('set one recipient', async () => {
            article.To = 'first@contact.com';
            expected = false;
        });

        it('set one recipient (other property)', async () => {
            article.Cc = 'first@contact.com';
            expected = false;
        });

        it('enable, one recipient is set', async () => {
            article.To = 'first@contact.com';
            await formValue.enable();
            expected = false;
        });

        it('check if ticket contact has impact (additional recipient in cc)', async () => {
            article.ticket.ContactID = 123; // ony counts in new context
            article.Cc = 'second@contact.com';
            expected = false;
        });

    });

});
