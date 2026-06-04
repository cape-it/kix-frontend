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
import { PlaceholderService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/PlaceholderService';
import { IPlaceholderHandler } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/IPlaceholderHandler';
import { AbstractPlaceholderHandler } from "../../frontend-applications/agent-portal/modules/base-components/webapp/core/AbstractPlaceholderHandler";
import { KIXObject } from '../../frontend-applications/agent-portal/model/kix/KIXObject';
import { KIXObjectType } from '../../frontend-applications/agent-portal/model/kix/KIXObjectType';

chai.use(chaiAsPromised);
const expect = chai.expect;

const placeholder_1 = '<KIX_TESTHANDLER_Attribute_1>';
const value_1 = 'Value_1';
const placeholder_2 = '<KIX_TESTHANDLER_Attribute_2>';
const value_2 = 'Value_2';
const placeholder_3 = '<KIX_TESTHANDLER_Attribute_3>';
const value_3 = 'Value_3';
const placeholder_4 = '<KIX_TESTHANDLERSHORT>';
const value_4 = 'Value_4';
const unknownPlaceholder = '<KIX_UNKNOWN_placeholder>';
const invalidPlaceholder = '<kix_wrong_placeholder>';
const invalidPlaceholder_2 = '<KIX_TESTHANDLER_>';

describe('Placeholder replacement', () => {

    describe('General placeholder handling', () => {
        const text = `Text with placeholder 1: ${placeholder_1} and placeholder 3: ${placeholder_3} and placeholder without attribute ${placeholder_4} and some invalid placeholders ${invalidPlaceholder} and ${invalidPlaceholder_2} and another valid placeholder: ${placeholder_2}.`;
        let testHandler: TestPlaceholderHandler;
        let testHandler2: TestPlaceholderHandlerSecond;

        before(() => {
            testHandler = new TestPlaceholderHandler();
            testHandler2 = new TestPlaceholderHandlerSecond();
            (PlaceholderService.getInstance() as any).placeholderHandler = [];
        });

        after(() => {
            (PlaceholderService.getInstance() as any).placeholderHandler = [];
        });

        it('Should extract correct placeholder', () => {
            const placeholders: string[] = PlaceholderService.getInstance().extractPlaceholders(text);

            expect(Array.isArray(placeholders), 'should found placeholders').is.true;
            expect(placeholders.length).equal(4);
            expect(placeholders.some((ph) => ph === placeholder_1)).is.true;
            expect(placeholders.some((ph) => ph === placeholder_2)).is.true;
            expect(placeholders.some((ph) => ph === placeholder_3)).is.true;
            expect(placeholders.some((ph) => ph === placeholder_4)).is.true;
            expect(placeholders.some((ph) => ph === invalidPlaceholder), 'invalid placeholder should not be found as placeholder').is.false;
            expect(placeholders.some((ph) => ph === invalidPlaceholder_2), 'invalid placeholder 2 should not be found as placeholder').is.false;
        });

        it('Should extract correct placeholder (use of &lt; and &gt; for < and >)', () => {
            const alsoValidPlaceholder = '&lt;KIX_TEST_Attribute&gt;';
            const text = `Text with placeholders: ${alsoValidPlaceholder} and <KIX_TEST_Attribute2>`;
            const placeholders: string[] = PlaceholderService.getInstance().extractPlaceholders(text);

            expect(Array.isArray(placeholders), 'should found placeholders').is.true;
            expect(placeholders.length).equal(2);
            expect(placeholders.some((ph) => ph === alsoValidPlaceholder)).is.true;
        });

        it('Should register handler', () => {
            PlaceholderService.getInstance().registerPlaceholderHandler(testHandler2);
            PlaceholderService.getInstance().registerPlaceholderHandler(testHandler);
            expect(Array.isArray(PlaceholderService.getInstance()['placeholderHandler'])).is.true;
            expect(PlaceholderService.getInstance()['placeholderHandler'].length).equal(2);
        });

        it('Should return correct handler by object string', () => {
            const handler: IPlaceholderHandler = PlaceholderService.getInstance().getHandler('TESTHANDLER');

            expect(handler).exist;
            expect(handler instanceof TestPlaceholderHandler, 'Handler is not expected handler - wrong instance.').is.true;
            expect(handler.handlerId, 'Handler is not expected handler - wrong id.').equal(testHandler.handlerId);
        });

        it('Should return correct handler by object type', () => {
            const handler: IPlaceholderHandler = PlaceholderService.getInstance().getHandlerByObjectType(KIXObjectType.TICKET);

            expect(handler).exist;
            expect(handler instanceof TestPlaceholderHandlerSecond, 'Handler is not expected handler - wrong instance.').is.true;
            expect(handler.handlerId, 'Handler is not expected handler - wrong id.').equal(testHandler2.handlerId);
        });

        it('Should correctly replace placeholders', async () => {
            const expectedText = `Text with placeholder 1: ${value_1} and placeholder 3: ${value_3} and placeholder without attribute ${value_4} and some invalid placeholders ${invalidPlaceholder} and ${invalidPlaceholder_2} and another valid placeholder: ${value_2}.`;
            const result: string = await PlaceholderService.getInstance().replacePlaceholders(text);
            expect(result).exist;
            expect(!!result.length).is.true;
            expect(result).equal(expectedText);
        });

        it('Should correctly replace unknown placeholder with empty string', async () => {
            const expectedText = `This is a Text with an unknown placeholder:  and an valid known placeholder: ${value_1}.`;
            const text = `This is a Text with an unknown placeholder: ${unknownPlaceholder} and an valid known placeholder: ${placeholder_1}.`;

            const placeholders: string[] = PlaceholderService.getInstance().extractPlaceholders(text);
            expect(Array.isArray(placeholders)).is.true;
            expect(placeholders.length).equal(2);
            expect(placeholders.some((ph) => ph === unknownPlaceholder)).is.true;

            const result: string = await PlaceholderService.getInstance().replacePlaceholders(text);
            expect(result).exist;
            expect(!!result.length).is.true;
            expect(result).equal(expectedText);
        });

        it('Should replace same placeholder with same string', async () => {
            const expectedText = `This is a Text with multiple equal placeholders ${value_1} and ${value_1} and another ${value_1}.`;
            const text = `This is a Text with multiple equal placeholders ${placeholder_1} and ${placeholder_1} and another ${placeholder_1}.`;

            const placeholders: string[] = PlaceholderService.getInstance().extractPlaceholders(text);
            expect(Array.isArray(placeholders)).is.true;
            expect(placeholders.length).equal(3);

            const result: string = await PlaceholderService.getInstance().replacePlaceholders(text);
            expect(result).exist;
            expect(!!result.length).is.true;
            expect(result).equal(expectedText);
        });

        it('Should unregister handler', () => {
            PlaceholderService.getInstance().unregisterPlaceholderHandler(testHandler.handlerId);
            expect(Array.isArray(PlaceholderService.getInstance()['placeholderHandler'])).is.true;
            expect(PlaceholderService.getInstance()['placeholderHandler'].length).equal(1);
            PlaceholderService.getInstance().unregisterPlaceholderHandler(testHandler2.handlerId);
            expect(Array.isArray(PlaceholderService.getInstance()['placeholderHandler'])).is.true;
            expect(PlaceholderService.getInstance()['placeholderHandler'].length).equal(0);
        });

    });

});

class TestPlaceholderHandler extends AbstractPlaceholderHandler {

    public handlerId: string = '123-test-handler';

    protected objectStrings: string[] = [
        'TESTHANDLER', 'TESTHANDLERSHORT'
    ];

    public async replace(placeholder: string, object: KIXObject): Promise<string> {
        switch (placeholder) {
            case placeholder_1:
                return value_1
            case placeholder_2:
                return value_2
            case placeholder_3:
                return value_3
            case placeholder_4:
                return value_4;
            default:
        }
        return '';
    }
}

class TestPlaceholderHandlerSecond extends AbstractPlaceholderHandler {

    public handlerId: string = '321-test-handler';

    protected objectStrings: string[] = [
        'TESTHANDLER'
    ];

    public isHandlerForObjectType(objectType: KIXObjectType): boolean {
        return objectType === KIXObjectType.TICKET;
    }
}
