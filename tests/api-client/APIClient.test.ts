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
import { APIClient } from '../../src/frontend-applications/agent-portal/api-client/APIClient';
import { ClientStorageService } from '../../src/frontend-applications/agent-portal/modules/base-components/webapp/core/ClientStorageService';
import { IdService } from '../../src/frontend-applications/agent-portal/model/IdService';
import { APIHeader } from '../../src/frontend-applications/agent-portal/server/api/APIHeader';

chai.use(chaiAsPromised);
const expect = chai.expect;

const testBaseUrl = 'http://kixtest.de';

describe('APIClient Tests', () => {

    let originalApplicationUrl: () => string;
    let originalBaseRoute: () => string;
    let originalOption: (key: string) => string

    before(() => {
        ClientStorageService.application = 'agent-portal';

        originalApplicationUrl = ClientStorageService.getApplicationUrl;
        ClientStorageService.getApplicationUrl = () => testBaseUrl

        originalBaseRoute = ClientStorageService.getBaseRoute;
        ClientStorageService.getBaseRoute = () => '';

        originalOption = ClientStorageService.getOption;
        ClientStorageService.getOption = (key: string): string => {
            return key === 'RelevantOrganisationID' ? '1' : ''
        }
    });

    after(() => {
        ClientStorageService.getApplicationUrl = originalApplicationUrl;
        ClientStorageService.getBaseRoute = originalBaseRoute;
        ClientStorageService.getOption = originalOption;
    });

    describe('Prepare Body', () => {

        describe('Create a body with FormData', () => {

            const body = new FormData();
            const options = { body: 0 };

            before(() => {
                TestAPIClient.prepareBody(options, body);
            });

            it('the body should be used as FormData directly', () => {
                expect(options.body).instanceOf(FormData);
            });
        });

        describe('Create a body from object', () => {

            const body = { title: 'Testobject' };
            const options = { body: 0 };

            before(() => {
                TestAPIClient.prepareBody(options, body);
            });

            it('the body should be stringified', () => {
                expect(typeof options.body === 'string').true;
            });
        });

    });

    describe('Prepare URL', () => {

        describe('Prepare URL without objectIds and without query', () => {

            it('Should create a correct url for tickets/2', () => {
                const url = TestAPIClient.prepareUrl('tickets/2', null, null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/2`);
            });

            it('Should create a correct url for configitems/2,3,4', () => {
                const url = TestAPIClient.prepareUrl('configitems/2,3,4', null, null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/configitems/2,3,4`);
            });

        });

        describe('Prepare URL without objectIds and without query', () => {

            it('Should create a correct url for tickets/2', () => {
                const url = TestAPIClient.prepareUrl('tickets/2', null, null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/2`);
            });

            it('Should create a correct url for configitems/2,3,4', () => {
                const url = TestAPIClient.prepareUrl('configitems/2,3,4', null, null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/configitems/2,3,4`);
            });

        });

        describe('Prepare URL with objectIds and without query', () => {

            it('Should create a correct url for tickets and id 9', () => {
                const url = TestAPIClient.prepareUrl('tickets', [9], null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/9`);
            });

            it('Should create a correct url for configitems and ids 5,6,7,8', () => {
                const url = TestAPIClient.prepareUrl('configitems', [5, 6, 7, 8], null);
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/configitems/5,6,7,8`);
            });

        });

        describe('Prepare URL without objectIds and with query', () => {

            it('Should create a correct url for tickets and query test=kixtest', () => {
                const url = TestAPIClient.prepareUrl('tickets', null, { test: 'kixtest' });
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets?test=kixtest`);
            });

            it('Should create a correct url for tickets and with multiple query parameters', () => {
                const url = TestAPIClient.prepareUrl(
                    'tickets', null,
                    {
                        test: 'kixtest',
                        test2: 12344,
                        test3: 'abcdefg'
                    }
                );
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets?test=kixtest&test2=12344&test3=abcdefg`);
            });

            it('Should create a correct url for tickets and with query parameters object values', () => {
                const url = TestAPIClient.prepareUrl(
                    'tickets', null,
                    {
                        test: JSON.stringify({ title: 'test' })
                    }
                );
                const encodedParamValue = encodeURIComponent('{"title":"test"}');
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets?test=${encodedParamValue}`);
            });

        });

        describe('Prepare URL with objectIds and with query', () => {

            it('Should create a correct url for tickets and query test=kixtest', () => {
                const url = TestAPIClient.prepareUrl('tickets', [1], { test: 'kixtest' });
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/1?test=kixtest`);
            });

            it('Should create a correct url for tickets and with multiple query parameters', () => {
                const url = TestAPIClient.prepareUrl(
                    'tickets', [2, 3, 4],
                    {
                        test: 'kixtest',
                        test2: 12344,
                        test3: 'abcdefg'
                    }
                );
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/2,3,4?test=kixtest&test2=12344&test3=abcdefg`);
            });

            it('Should create a correct url for tickets and with query parameters object values', () => {
                const url = TestAPIClient.prepareUrl(
                    'tickets', [9],
                    {
                        test: JSON.stringify({ title: 'test' })
                    }
                );
                const encodedParamValue = encodeURIComponent('{"title":"test"}');
                expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/9?test=${encodedParamValue}`);
            });
        });

    });

    describe('Prepare Headers', () => {

        describe('Create default kix headers if nothing is given', () => {

            let originalGenerateId: () => string;
            let headers: any;

            before(() => {
                originalGenerateId = IdService.generateDateBasedId;
                IdService.generateDateBasedId = () => '1234567890'

                headers = TestAPIClient.prepareHeaders();
            });

            after(() => {
                IdService.generateDateBasedId = originalGenerateId;
            });

            it('Should initialize headers object', () => {
                expect(headers).not.undefined;
            });

            it('Should not contain a content type', () => {
                expect(headers['Content-Type']).undefined;
            });

            it('Should contain the relevant organisation id', () => {
                expect(headers[APIHeader.KIX_HEADER_RELEVANT_ORG_ID]).not.undefined;
                expect(headers[APIHeader.KIX_HEADER_RELEVANT_ORG_ID]).equals('1');
            });

            it('Should contain the kix application', () => {
                expect(headers[APIHeader.KIX_APPLICATION]).not.undefined;
                expect(headers[APIHeader.KIX_APPLICATION]).equals('agent-portal');
            });

            it('Should contain the base route', () => {
                expect(headers[APIHeader.KIX_HEADER_BASE_ROUTE]).not.undefined;
                expect(headers[APIHeader.KIX_HEADER_BASE_ROUTE]).equals('');
            });

            it('Should contain the request id', () => {
                expect(headers[APIHeader.KIX_HEADER_REQUEST_ID]).not.undefined;
                expect(headers[APIHeader.KIX_HEADER_REQUEST_ID]).equals('1234567890');
            });
        });

        describe('Create default headers with json content', () => {

            it('Should set the content type to application/json', () => {
                const headers = TestAPIClient.prepareHeaders(true);
                expect(headers['Content-Type']).not.undefined;
                expect(headers['Content-Type']).equals('application/json');
            });

        });

        describe('Create default headers with given headers', () => {

            it('Should contain the given headers', () => {
                const headers = TestAPIClient.prepareHeaders(false, { test: 1234, request: 'test' });
                expect(headers['test']).not.undefined;
                expect(headers['test']).equals(1234);

                expect(headers['request']).not.undefined;
                expect(headers['request']).equals('test');
            });

            it('Should overwrite the given headers with defaults', () => {
                const myHeaders: any = {};
                myHeaders[APIHeader.KIX_APPLICATION] = 'my-app';
                myHeaders[APIHeader.KIX_HEADER_RELEVANT_ORG_ID] = '987654';
                myHeaders[APIHeader.KIX_HEADER_BASE_ROUTE] = 'my-base-route';
                myHeaders[APIHeader.KIX_HEADER_REQUEST_ID] = 'abcdefg';
                myHeaders['Content-Type'] = 'my-content';

                const headers = TestAPIClient.prepareHeaders(true, myHeaders);

                expect(headers[APIHeader.KIX_APPLICATION]).not.equals('my-app');
                expect(headers[APIHeader.KIX_APPLICATION]).equals('agent-portal');

                expect(headers[APIHeader.KIX_HEADER_RELEVANT_ORG_ID]).not.equals('987654');
                expect(headers[APIHeader.KIX_HEADER_RELEVANT_ORG_ID]).equals('1');

                expect(headers[APIHeader.KIX_HEADER_BASE_ROUTE]).not.equals('my-base-route');
                expect(headers[APIHeader.KIX_HEADER_BASE_ROUTE]).equals('');

                expect(headers[APIHeader.KIX_HEADER_REQUEST_ID]).not.equals('abcdefg');

                expect(headers['Content-Type']).not.equals('my-content');
                expect(headers['Content-Type']).equals('application/json');
            });
        });

    });
});

class TestAPIClient extends APIClient {

    public static prepareBody(options: any, body?: any): void {
        super.prepareBody(options, body);
    }

    public static prepareUrl(relativeUrl: string, objectIds: Array<string | number>, query: any): string {
        return super.prepareUrl(relativeUrl, objectIds, query);
    }

    public static prepareHeaders(json?: boolean, headers?: any): any {
        return super.prepareHeaders(json, headers);
    }

}