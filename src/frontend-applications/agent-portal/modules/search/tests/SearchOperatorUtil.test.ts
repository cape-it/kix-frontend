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
import { TranslationService } from '../../translation/webapp/core/TranslationService';
import { SearchOperator } from '../model/SearchOperator';
import { SearchOperatorUtil } from '../webapp/core/SearchOperatorUtil';

chai.use(chaiAsPromised);
const expect = chai.expect;

// ============================================================================
// Erwartetes Operator -> Uebersetzungs-Key-Mapping (gemaess Implementierung)
// ============================================================================

const EXPECTED_TRANSLATIONS: Array<[SearchOperator | string, string]> = [
    [SearchOperator.BETWEEN, 'Translatable#between'],
    [SearchOperator.CONTAINS, 'Translatable#contains'],
    [SearchOperator.EMPTY, 'Translatable#is empty'],
    [SearchOperator.ENDS_WITH, 'Translatable#ends with'],
    [SearchOperator.EQUALS, 'Translatable#equals'],
    [SearchOperator.GREATER_THAN, 'Translatable#after'],
    [SearchOperator.GREATER_THAN_OR_EQUAL, 'Translatable#since'],
    [SearchOperator.IN, 'Translatable#contained in'],
    [SearchOperator.NOT_IN, 'Translatable#not contained in'],
    [SearchOperator.LESS_THAN, 'Translatable#before'],
    [SearchOperator.LESS_THAN_OR_EQUAL, 'Translatable#until'],
    [SearchOperator.LIKE, 'Translatable#Wildcard Search'],
    [SearchOperator.NOT_EQUALS, 'Translatable#unequal'],
    [SearchOperator.STARTS_WITH, 'Translatable#starts with'],
    [SearchOperator.IN_LESS_THAN, 'Translatable#in less than'],
    [SearchOperator.IN_MORE_THAN, 'Translatable#in more than'],
    [SearchOperator.LESS_THAN_AGO, 'Translatable#less than ago'],
    [SearchOperator.MORE_THAN_AGO, 'Translatable#more than ago'],
    [SearchOperator.WITHIN_THE_LAST, 'Translatable#within the last'],
    [SearchOperator.WITHIN_THE_NEXT, 'Translatable#within the next'],
    [SearchOperator.WITHIN, 'Translatable#within']
];

// ============================================================================
// Suite
// ============================================================================

describe('SearchOperatorUtil', () => {

    const originalTranslate = TranslationService.translate;

    /** Aufgezeichnete Uebersetzungs-Keys je getText-Aufruf */
    let translateCalls: string[];

    beforeEach(() => {
        translateCalls = [];

        // Deterministischer Stub: liefert "translated:<key>" und zeichnet auf
        TranslationService.translate = (async (key: string) => {
            translateCalls.push(key);
            return `translated:${key}`;
        }) as any;
    });

    after(() => {
        TranslationService.translate = originalTranslate;
    });

    // ========================================================================
    // getText - bekannte Operatoren
    // ========================================================================

    describe('getText - bekannte Operatoren', () => {

        // Datengetrieben: ein Test je Operator, damit Fehlschlaege eindeutig
        // dem falschen Mapping zugeordnet werden koennen
        EXPECTED_TRANSLATIONS.forEach(([operator, expectedKey]) => {

            it(`mappt ${operator} auf "${expectedKey}"`, async () => {
                const text = await SearchOperatorUtil.getText(operator);

                expect(text).to.equal(`translated:${expectedKey}`);
                expect(translateCalls, `translate wurde nicht mit "${expectedKey}" aufgerufen`)
                    .to.deep.equal([expectedKey]);
            });
        });

        it('ruft translate pro Aufruf genau einmal auf', async () => {
            await SearchOperatorUtil.getText(SearchOperator.EQUALS);

            expect(translateCalls).to.have.lengthOf(1);
        });
    });

    // ========================================================================
    // getText - Default-Fall (unbekannte Operatoren)
    // ========================================================================

    describe('getText - Default-Fall', () => {

        it('gibt einen unbekannten Operator unveraendert zurueck', async () => {
            const text = await SearchOperatorUtil.getText('UNBEKANNT');

            expect(text).to.equal('UNBEKANNT');
            expect(translateCalls, 'translate haette nicht aufgerufen werden duerfen')
                .to.have.lengthOf(0);
        });

        it('gibt einen leeren String unveraendert zurueck', async () => {
            const text = await SearchOperatorUtil.getText('');

            expect(text).to.equal('');
            expect(translateCalls).to.have.lengthOf(0);
        });

        it('gibt undefined unveraendert zurueck', async () => {
            const text = await SearchOperatorUtil.getText(undefined as any);

            expect(text).to.equal(undefined);
            expect(translateCalls).to.have.lengthOf(0);
        });

        it('gibt null unveraendert zurueck', async () => {
            const text = await SearchOperatorUtil.getText(null as any);

            expect(text).to.equal(null);
            expect(translateCalls).to.have.lengthOf(0);
        });
    });

    // ========================================================================
    // getText - Enum-Wert vs. String-Literal
    // ========================================================================

    describe('getText - Enum-Wert und String-Literal sind aequivalent', () => {

        // Der Switch vergleicht gegen die Enum-Werte; ein reines String-Literal
        // mit demselben Wert muss identisch behandelt werden
        const literals: Array<[string, string]> = [
            ['EQ', 'Translatable#equals'],
            ['NE', 'Translatable#unequal'],
            ['LT', 'Translatable#before'],
            ['GT', 'Translatable#after'],
            ['LTE', 'Translatable#until'],
            ['GTE', 'Translatable#since'],
            ['!IN', 'Translatable#not contained in'],
            ['STARTSWITH', 'Translatable#starts with']
        ];

        literals.forEach(([literal, expectedKey]) => {

            it(`mappt das Literal "${literal}" auf "${expectedKey}"`, async () => {
                const text = await SearchOperatorUtil.getText(literal);

                expect(text).to.equal(`translated:${expectedKey}`);
                expect(translateCalls).to.deep.equal([expectedKey]);
            });
        });
    });

    // ========================================================================
    // Vollstaendigkeit: jedes Enum-Mitglied ist gemappt
    // ========================================================================

    describe('Vollstaendigkeit des Mappings', () => {

        it('jeder SearchOperator-Wert wird uebersetzt (kein Default-Fall)', async () => {
            // Reverse-Mapping des Enums (TS-String-Enums haben keine Reverse-Keys,
            // daher ueber Object.values pruefen)
            const operatorValues = Object.values(SearchOperator)
                .filter((v) => typeof v === 'string') as string[];

            expect(
                operatorValues.length,
                'SearchOperator-Enum ist leer - Testannahme ungueltig'
            ).to.be.at.least(1);

            const unmapped: string[] = [];
            for (const value of operatorValues) {
                translateCalls = [];
                await SearchOperatorUtil.getText(value);
                if (!translateCalls.length) {
                    unmapped.push(value);
                }
            }

            expect(
                unmapped,
                `Folgende SearchOperator-Werte haben kein Uebersetzungs-Mapping: `
                + `${unmapped.join(', ')}`
            ).to.have.lengthOf(0);
        });

        it('die Mapping-Tabelle ist eindeutig (kein Operator doppelt)', () => {
            const operators = EXPECTED_TRANSLATIONS.map(([op]) => op);
            const unique = new Set(operators);

            expect(unique.size).to.equal(operators.length);
        });

        it('jeder Uebersetzungs-Key wird nur einmal verwendet', () => {
            const keys = EXPECTED_TRANSLATIONS.map(([, key]) => key);
            const unique = new Set(keys);

            expect(unique.size).to.equal(keys.length);
        });
    });
});