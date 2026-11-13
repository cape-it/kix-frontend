/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { EmailRecipientUtil } from '../webapp/core/EmailRecipientUtil';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('EmailRecipientUtil', () => {

    // ========================================================================
    // splitEmailString
    // ========================================================================

    describe('splitEmailString', () => {

        it('Should return one entry with quoted namen whith comma', () => {
            expect(EmailRecipientUtil.splitEmailString('"Muster, Max" <max@muster.de>'))
                .to.deep.equal(['"Muster, Max" <max@muster.de>']);
        });

        it('Should return two entries with quoted names whith comma (regression)', () => {
            expect(EmailRecipientUtil.splitEmailString(
                '"Muster, Max" <max@muster.de>, "Smith, John" <john@smith.de>'
            )).to.deep.equal([
                '"Muster, Max" <max@muster.de>',
                '"Smith, John" <john@smith.de>'
            ]);
        });

        it('Should return 3 entries (quoted/unquoted/pure)', () => {
            const result = EmailRecipientUtil.splitEmailString('"A, B" <a@b.c>, c@d.e, E F <f@g.h>');
            expect(result).to.have.lengthOf(3);
            expect(result[0]).to.equal('"A, B" <a@b.c>');
            expect(result[1]).to.equal('c@d.e');
            expect(result[2]).to.equal('E F <f@g.h>');
        });

        it('Should return one entry (one unqouted name)', () => {
            expect(EmailRecipientUtil.splitEmailString('Max <max@muster.de>'))
                .to.deep.equal(['Max <max@muster.de>']);
        });

        it('Should return one entry (one qouted name)', () => {
            expect(EmailRecipientUtil.splitEmailString('"Max" <max@muster.de>'))
                .to.deep.equal(['"Max" <max@muster.de>']);
        });

        it('Should return one entry (with brackets)', () => {
            expect(EmailRecipientUtil.splitEmailString('[Muster] <max@muster.de>'))
                .to.deep.equal(['[Muster] <max@muster.de>']);
        });

        it('Should return two pure entries', () => {
            expect(EmailRecipientUtil.splitEmailString('a@b.de, c@d.de'))
                .to.deep.equal(['a@b.de', 'c@d.de']);
        });

        it('Should return two pure entries (no whitspace in input)', () => {
            expect(EmailRecipientUtil.splitEmailString('a@b.de,c@d.de'))
                .to.deep.equal(['a@b.de', 'c@d.de']);
        });

        it('Should return one antry with invalid input (missing closing angle bracket, at least the email is kept)', () => {
            expect(EmailRecipientUtil.splitEmailString('"Max Muster" <max@muster.de'))
                .to.deep.equal(['max@muster.de']);
        });

        it('Should return an empty array for empty input string', () => {
            expect(EmailRecipientUtil.splitEmailString('')).to.deep.equal([]);
        });

        it('Should return an empty array if input contains no email-like string', () => {
            expect(EmailRecipientUtil.splitEmailString('no-email-string')).to.deep.equal([]);
        });

        it('Should return an empty array if input is not a string', () => {
            expect(EmailRecipientUtil.splitEmailString(null)).to.deep.equal([]);
            expect(EmailRecipientUtil.splitEmailString(undefined)).to.deep.equal([]);
            expect(EmailRecipientUtil.splitEmailString(42 as any)).to.deep.equal([]);
        });
    });

    // ========================================================================
    // getEmailParts
    // ========================================================================

    describe('getEmailParts', () => {

        it('Should get simple name and email parts (unqouted)', () => {
            expect(EmailRecipientUtil.getEmailParts('Max Muster <max@muster.de>'))
                .to.deep.equal({ name: 'Max Muster', email: 'max@muster.de' });
        });

        it('Should get simple name and email parts (qouted) - but result name should not contain qoutes', () => {
            expect(EmailRecipientUtil.getEmailParts('"Max Muster" <max@muster.de>'))
                .to.deep.equal({ name: 'Max Muster', email: 'max@muster.de' });
        });

        it('Should return result name as undefined if input is just email adress', () => {
            expect(EmailRecipientUtil.getEmailParts('max@muster.de'))
                .to.deep.equal({ name: undefined, email: 'max@muster.de' });
        });

        it('Should also trim whitespace', () => {
            expect(EmailRecipientUtil.getEmailParts('  max@muster.de  '))
                .to.deep.equal({ name: undefined, email: 'max@muster.de' });
        });

        it('Should not throw errors on not string inputs', () => {
            expect(() => EmailRecipientUtil.getEmailParts(42 as any)).to.not.throw();
            expect(EmailRecipientUtil.getEmailParts(42 as any))
                .to.deep.equal({ name: undefined, email: 42 });
            expect(() => EmailRecipientUtil.getEmailParts({} as any)).to.not.throw();
        });

        it('Should not throw an error an return input as email adress if parsing not possible', () => {
            expect(() => EmailRecipientUtil.getEmailParts('Max Muster <max@muster.de')).to.not.throw();
            const parts = EmailRecipientUtil.getEmailParts('Max Muster <max@muster.de');
            expect(parts).to.be.an('object');
            expect(parts.email).to.be.a('string');
            expect(parts.email).to.equal('Max Muster <max@muster.de');
        });
    });

    // ========================================================================
    // parseAddresses
    // ========================================================================

    describe('parseAddresses', () => {

        it('Should parse two valid email adresses', () => {
            const result = EmailRecipientUtil.parseAddresses('"Max Muster" <max@muster.de>, john@smith.de');
            expect(result).to.have.lengthOf(2);
            expect(result[0].email).to.equal('max@muster.de');
            expect(result[0].name).to.equal('Max Muster');
            expect(result[1].email).to.equal('john@smith.de');
            expect(result[1].name).to.be.undefined;
        });

        it('Should pares a pure emails address', () => {
            const result = EmailRecipientUtil.parseAddresses('max@muster.de');
            expect(result).to.have.lengthOf(1);
            expect(result[0].email).to.equal('max@muster.de');
            expect(result[0].name).to.be.undefined;
        });

        it('Should return an empty array for empty string input', () => {
            expect(EmailRecipientUtil.parseAddresses('')).to.deep.equal([]);
        });

        // our fallback split is used
        it('Should return one entry even with invalid input (not qouted name)', () => {
            const result = EmailRecipientUtil.parseAddresses('Max Muster <max@muster.de>');
            expect(result.length).to.equal(1);
            expect(result[0].email).to.equal('max@muster.de');
            expect(result[0].name).to.equal('Max Muster');
        });

        it('Should return one entry even with invalid input (not qouted name and with comma)', () => {
            const result = EmailRecipientUtil.parseAddresses('Muster, Max <max@muster.de>');
            expect(result.length).to.equal(1);
            expect(result[0].email).to.equal('max@muster.de');
            expect(result[0].name).to.equal('Muster, Max');
        });

        it('Should return one entry with at least email even with invalid input (missing closing angle bracket)', () => {
            const result = EmailRecipientUtil.parseAddresses('Max Muster <max@muster.de');
            expect(result.length).to.equal(1);
            expect(result[0].email).to.equal('max@muster.de');
            expect(result[0].name).to.be.undefined;
        });

        it('Should not throw error for a not email-like string', () => {
            expect(() => EmailRecipientUtil.parseAddresses('no-email-string')).to.not.throw();
            expect(EmailRecipientUtil.parseAddresses('no-email-string')).to.be.an('array');
        });
    });

    // ========================================================================
    // parseAddressesAsStrings
    // ========================================================================

    describe('parseAddressesAsStrings', () => {

        it('Should return entries as given if valid emails', () => {
            const result = EmailRecipientUtil.parseAddressesAsStrings('"Max Muster" <max@muster.de>,"m.muster" <max@muster.fr>');
            expect(result).to.have.lengthOf(2);
            expect(result[0]).to.equal('"Max Muster" <max@muster.de>');
            expect(result[1]).to.equal('"m.muster" <max@muster.fr>');
        });

        it('Should return entries as given if just email addresses', () => {
            const result = EmailRecipientUtil.parseAddressesAsStrings('john@smith.de, jane@doe.com'
            );
            expect(result).to.have.lengthOf(2);
            expect(result[0]).to.equal('john@smith.de');
            expect(result[1]).to.equal('jane@doe.com');
        });

        it('Should return 6 entries and add missing qoutes on names', () => {
            const result = EmailRecipientUtil.parseAddressesAsStrings(
                '"Max Muster" <max@muster.de>,john@smith.de,Muster, Max <max@muster.com>, jane@doe.com ,Max <max@muster.it>,"m.muster" <max@muster.fr>'
            );
            expect(result).to.have.lengthOf(6);
            expect(result[0]).to.equal('"Max Muster" <max@muster.de>');
            expect(result[1]).to.equal('john@smith.de');
            expect(result[2]).to.equal('"Muster, Max" <max@muster.com>'); // now with qoutes
            expect(result[3]).to.equal('jane@doe.com');
            expect(result[4]).to.equal('"Max" <max@muster.it>'); // now with qoutes
            expect(result[5]).to.equal('"m.muster" <max@muster.fr>');
        });
    });
});