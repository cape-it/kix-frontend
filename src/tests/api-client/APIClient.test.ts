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
import { APIClient } from '../../frontend-applications/agent-portal/api-client/APIClient';
import { ClientStorageService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/ClientStorageService';
import { IdService } from '../../frontend-applications/agent-portal/model/IdService';
import { APIHeader } from '../../frontend-applications/agent-portal/server/api/APIHeader';
import { NotificationWorker } from '../../frontend-applications/agent-portal/modules/notification/webapp/core/NotificationWorker';
import { RequestMethod } from '../../server/model/rest/RequestMethod';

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

        describe('Create a body without body', () => {

            const options = { body: 0 };

            before(() => {
                TestAPIClient.prepareBody(options, undefined);
            });

            it('the body should remain untouched', () => {
                expect(options.body).equals(0);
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

    // ==================== Extended Tests ====================

    describe('getUrl', () => {

        it('should add a leading slash if missing', () => {
            const url = APIClient.getUrl('tickets');
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets`);
        });

        it('should keep an existing leading slash', () => {
            const url = APIClient.getUrl('/tickets');
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets`);
        });

        it('should append object ids', () => {
            const url = APIClient.getUrl('tickets', [1, 2, 3]);
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/1,2,3`);
        });

        it('should encode object ids', () => {
            const url = APIClient.getUrl('tickets', ['a b']);
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/a%20b`);
        });

        it('should append query parameters', () => {
            const url = APIClient.getUrl('tickets', [1], { limit: 10 });
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/1?limit=10`);
        });

        it('should combine object ids and query parameters', () => {
            const url = APIClient.getUrl('tickets', [1], { limit: 10, sort: 'Ticket.Title' });
            expect(url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/1?limit=10&sort=${encodeURIComponent('Ticket.Title')}`);
        });

    });

    describe('prepareObjectIdsString', () => {

        it('should return an empty string for an empty array', () => {
            expect(TestAPIClient.prepareObjectIdsString([])).equals('');
        });

        it('should return an empty string for undefined', () => {
            expect(TestAPIClient.prepareObjectIdsString(undefined)).equals('');
        });

        it('should prefix a single id with a slash', () => {
            expect(TestAPIClient.prepareObjectIdsString([9])).equals('/9');
        });

        it('should join multiple ids with commas', () => {
            expect(TestAPIClient.prepareObjectIdsString([5, 6, 7])).equals('/5,6,7');
        });

        it('should encode each id', () => {
            expect(TestAPIClient.prepareObjectIdsString(['a b', 'c/d'])).equals('/a%20b,c%2Fd');
        });

    });

    describe('prepareQueryString', () => {

        it('should return an empty string for null', () => {
            expect(TestAPIClient.prepareQueryString(null)).equals('');
        });

        it('should return an empty string for an empty object', () => {
            expect(TestAPIClient.prepareQueryString({})).equals('');
        });

        it('should skip null and undefined values', () => {
            expect(TestAPIClient.prepareQueryString({ a: null, b: undefined, c: 'x' })).equals('?c=x');
        });

        it('should keep values that are not null or undefined (e.g. 0, empty string)', () => {
            expect(TestAPIClient.prepareQueryString({ a: 0, b: '' })).equals('?a=0&b=');
        });

        it('should encode parameter values', () => {
            expect(TestAPIClient.prepareQueryString({ q: 'a b&c' })).equals(`?q=${encodeURIComponent('a b&c')}`);
        });

    });

    describe('executeRequest', () => {

        let originalFetch;
        let originalInitClientRequestId;
        let originalSendMessage;
        let sentMessages: any[] = [];
        let lastFetchArgs: { url: string; options: any } = null;

        beforeEach(() => {
            originalFetch = (global as any).fetch;
            originalInitClientRequestId = ClientStorageService.initClientRequestId;
            originalSendMessage = NotificationWorker.getInstance().sendMessage;

            ClientStorageService.initClientRequestId = () => { };
            NotificationWorker.getInstance().sendMessage = (message: any) => {
                sentMessages.push(message);
            };
            sentMessages = [];
            lastFetchArgs = null;

            (global as any).fetch = async (url: string, options: any) => {
                lastFetchArgs = { url, options };
                return (global as any).__mockResponse;
            };
        });

        afterEach(() => {
            (global as any).fetch = originalFetch;
            delete (global as any).__mockResponse;
            ClientStorageService.initClientRequestId = originalInitClientRequestId;
            NotificationWorker.getInstance().sendMessage = originalSendMessage;
        });

        describe('Successful GET request', () => {

            it('should return the response and not trigger a notification', async () => {
                (global as any).__mockResponse = { status: 200, statusText: 'OK' };

                const response = await APIClient.executeRequest(RequestMethod.GET, 'tickets');

                expect(response).exist;
                expect(response.status).equals(200);
                expect(sentMessages.length).equals(0);
            });

            it('should request the prepared url with kix headers', async () => {
                (global as any).__mockResponse = { status: 200, statusText: 'OK' };

                await APIClient.executeRequest(RequestMethod.GET, 'tickets', undefined, { limit: 5 }, [1]);

                expect(lastFetchArgs.url).equals(`${testBaseUrl}${APIClient.API_PREFIX}/tickets/1?limit=5`);
                expect(lastFetchArgs.options.method).equals(RequestMethod.GET);
                expect(lastFetchArgs.options.headers[APIHeader.KIX_APPLICATION]).equals('agent-portal');
                expect(lastFetchArgs.options.headers[APIHeader.KIX_HEADER_REQUEST_ID]).not.undefined;
            });

        });

        describe('Successful POST request', () => {

            it('should stringify the body and set the json content type', async () => {
                (global as any).__mockResponse = { status: 201, statusText: 'Created' };

                await APIClient.executeRequest(RequestMethod.POST, 'tickets', { Title: 'test' });

                expect(lastFetchArgs.options.body).equals(JSON.stringify({ Title: 'test' }));
                expect(lastFetchArgs.options.headers['Content-Type']).equals('application/json');
            });

            it('should trigger a notification message', async () => {
                (global as any).__mockResponse = { status: 201, statusText: 'Created' };

                await APIClient.executeRequest(RequestMethod.POST, 'tickets', { Title: 'test' });

                expect(sentMessages.length).equals(1);
                expect(sentMessages[0]).deep.equals({ forceNotificationLoad: true });
            });

        });

        describe('Successful PATCH and DELETE requests', () => {

            it('should trigger a notification for PATCH', async () => {
                (global as any).__mockResponse = { status: 200, statusText: 'OK' };

                await APIClient.executeRequest(RequestMethod.PATCH, 'tickets/1', { Title: 'changed' });

                expect(sentMessages.length).equals(1);
            });

            it('should trigger a notification for DELETE', async () => {
                (global as any).__mockResponse = { status: 200, statusText: 'OK' };

                await APIClient.executeRequest(RequestMethod.DELETE, 'tickets/1');

                expect(sentMessages.length).equals(1);
            });

        });

        describe('Error handling', () => {

            it('should throw an error with the json error details for a 500 response', async () => {
                (global as any).__mockResponse = {
                    status: 500,
                    statusText: 'Internal Server Error',
                    json: async () => ({ Code: 'KIX-123', Message: 'Backend failure' })
                };

                try {
                    await APIClient.executeRequest(RequestMethod.GET, 'tickets');
                    expect.fail('should have thrown');
                } catch (error: any) {
                    expect(error.Code).equals('KIX-123');
                    expect(error.Message).equals('Backend failure');
                    expect(error.StatusCode).equals(500);
                }
            });

            it('should fall back to status and statusText when the error body is not json', async () => {
                (global as any).__mockResponse = {
                    status: 503,
                    statusText: 'Service Unavailable',
                    json: async () => { throw new Error('not json'); }
                };

                try {
                    await APIClient.executeRequest(RequestMethod.GET, 'tickets');
                    expect.fail('should have thrown');
                } catch (error: any) {
                    expect(Number(error.Code)).equals(503);
                    expect(error.Message).equals('Service Unavailable');
                    expect(Number(error.StatusCode)).equals(503);
                }
            });

            it('should not throw when handleError is false', async () => {
                (global as any).__mockResponse = {
                    status: 404,
                    statusText: 'Not Found',
                    json: async () => ({ Code: 'KIX-404', Message: 'Not found' })
                };

                const response = await APIClient.executeRequest(RequestMethod.GET, 'tickets', undefined, undefined, undefined, undefined, false);

                expect(response).exist;
                expect(response.status).equals(404);
            });

            it('should redirect to /auth on a 401 response', async () => {
                let replacedUrl: string = null;
                (global as any).window = {
                    location: {
                        replace: (url: string) => { replacedUrl = url; }
                    }
                };
                (global as any).__mockResponse = { status: 401, statusText: 'Unauthorized' };

                const response = await APIClient.executeRequest(RequestMethod.GET, 'tickets');

                delete (global as any).window;

                expect(replacedUrl).equals('/auth');
                expect(response).undefined;
            });

        });

        describe('Network errors', () => {

            it('should rethrow a network error', async () => {
                (global as any).fetch = async () => {
                    throw new Error('network down');
                };

                try {
                    await APIClient.executeRequest(RequestMethod.GET, 'tickets');
                    expect.fail('should have thrown');
                } catch (error: any) {
                    expect(error.message).equals('network down');
                }
            });

            it('should rethrow an AbortError without logging', async () => {
                const abortError: any = new Error('aborted');
                abortError.name = 'AbortError';

                let consoleErrorCalled = false;
                const originalConsoleError = console.error;
                console.error = () => { consoleErrorCalled = true; };

                (global as any).fetch = async () => {
                    throw abortError;
                };

                try {
                    await APIClient.executeRequest(RequestMethod.GET, 'tickets');
                    expect.fail('should have thrown');
                } catch (error: any) {
                    expect(error).equals(abortError);
                } finally {
                    console.error = originalConsoleError;
                }

                expect(consoleErrorCalled).false;
            });

        });

        describe('AbortController', () => {

            it('should pass the controller signal to fetch', async () => {
                (global as any).__mockResponse = { status: 200, statusText: 'OK' };
                const controller = new AbortController();

                await APIClient.executeRequest(RequestMethod.GET, 'tickets', undefined, undefined, undefined, controller);

                expect(lastFetchArgs.options.signal).equals(controller.signal);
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

    public static prepareObjectIdsString(objectIds: Array<string | number> = []): string {
        return super.prepareObjectIdsString(objectIds);
    }

    public static prepareQueryString(parameter: any): string {
        return super.prepareQueryString(parameter);
    }

}