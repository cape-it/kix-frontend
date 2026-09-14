/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import {
    resolveLanguageId,
    supportsFolding,
    CodeMirrorLanguageId
} from '../webapp/core/CodeMirrorLanguage';

const expect = chai.expect;

describe('CodeMirrorLanguage', () => {

    describe('resolveLanguageId', () => {

        it('should map the CM5 mode string "sql" to SQL', () => {
            expect(resolveLanguageId('sql')).to.equal(CodeMirrorLanguageId.SQL);
        });

        it('should map MIME variants of SQL to SQL', () => {
            expect(resolveLanguageId('text/x-sql')).to.equal(CodeMirrorLanguageId.SQL);
            expect(resolveLanguageId('application/sql')).to.equal(CodeMirrorLanguageId.SQL);
        });

        it('should map JSON to its own CM6 package, not to javascript', () => {
            expect(resolveLanguageId('json')).to.equal(CodeMirrorLanguageId.JSON);
            expect(resolveLanguageId('application/json')).to.equal(CodeMirrorLanguageId.JSON);
            expect(resolveLanguageId('text/json')).to.equal(CodeMirrorLanguageId.JSON);
        });

        it('should distinguish javascript, typescript, jsx and tsx', () => {
            expect(resolveLanguageId('javascript')).to.equal(CodeMirrorLanguageId.JAVASCRIPT);
            expect(resolveLanguageId('text/javascript')).to.equal(CodeMirrorLanguageId.JAVASCRIPT);
            expect(resolveLanguageId('typescript')).to.equal(CodeMirrorLanguageId.TYPESCRIPT);
            expect(resolveLanguageId('text/typescript')).to.equal(CodeMirrorLanguageId.TYPESCRIPT);
            expect(resolveLanguageId('jsx')).to.equal(CodeMirrorLanguageId.JSX);
            expect(resolveLanguageId('tsx')).to.equal(CodeMirrorLanguageId.TSX);
        });

        it('should map perl and yaml to the legacy stream parsers', () => {
            expect(resolveLanguageId('perl')).to.equal(CodeMirrorLanguageId.PERL);
            expect(resolveLanguageId('text/x-perl')).to.equal(CodeMirrorLanguageId.PERL);
            expect(resolveLanguageId('yaml')).to.equal(CodeMirrorLanguageId.YAML);
            expect(resolveLanguageId('text/x-yaml')).to.equal(CodeMirrorLanguageId.YAML);
            expect(resolveLanguageId('yml')).to.equal(CodeMirrorLanguageId.YAML);
        });

        it('should be case insensitive and trim surrounding whitespace', () => {
            expect(resolveLanguageId('  SQL  ')).to.equal(CodeMirrorLanguageId.SQL);
            expect(resolveLanguageId('Application/JSON')).to.equal(CodeMirrorLanguageId.JSON);
        });

        it('should return null for empty, null and undefined input', () => {
            expect(resolveLanguageId('')).to.be.null;
            expect(resolveLanguageId('   ')).to.be.null;
            expect(resolveLanguageId(null)).to.be.null;
            expect(resolveLanguageId(undefined)).to.be.null;
        });

        it('should return null for unsupported languages instead of throwing', () => {
            expect(resolveLanguageId('cobol')).to.be.null;
            expect(resolveLanguageId('text/x-unknown')).to.be.null;
        });

        it('should not resolve inherited Object properties', () => {
            expect(resolveLanguageId('toString')).to.be.null;
            expect(resolveLanguageId('constructor')).to.be.null;
            expect(resolveLanguageId('hasOwnProperty')).to.be.null;
            expect(resolveLanguageId('__proto__')).to.be.null;
        });

        it('should not resolve non-string input', () => {
            expect(resolveLanguageId(42 as unknown as string)).to.be.null;
            expect(resolveLanguageId({} as unknown as string)).to.be.null;
            expect(resolveLanguageId([] as unknown as string)).to.be.null;
        });
    });

    describe('supportsFolding', () => {

        it('should support folding for lezer based languages', () => {
            expect(supportsFolding(CodeMirrorLanguageId.SQL)).to.be.true;
            expect(supportsFolding(CodeMirrorLanguageId.JSON)).to.be.true;
            expect(supportsFolding(CodeMirrorLanguageId.JAVASCRIPT)).to.be.true;
            expect(supportsFolding(CodeMirrorLanguageId.TYPESCRIPT)).to.be.true;
            expect(supportsFolding(CodeMirrorLanguageId.JSX)).to.be.true;
            expect(supportsFolding(CodeMirrorLanguageId.TSX)).to.be.true;
        });

        it('should not support folding for stream parser languages', () => {
            expect(supportsFolding(CodeMirrorLanguageId.PERL)).to.be.false;
            expect(supportsFolding(CodeMirrorLanguageId.YAML)).to.be.false;
        });

        it('should not support folding for plain text', () => {
            expect(supportsFolding(null)).to.be.false;
        });
    });
});