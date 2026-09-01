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

import { RequestMethod } from '../../../server/model/rest/RequestMethod';
import { UserType } from '../../../frontend-applications/agent-portal/modules/user/model/UserType';
import { ObjectAPIClient } from '../../../frontend-applications/agent-portal/api-client/object/Object';
import { KIXObjectType } from '../../../frontend-applications/agent-portal/model/kix/KIXObjectType';
import { BrowserCacheService } from '../../../frontend-applications/agent-portal/modules/base-components/webapp/core/CacheService';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Object', () => {

    describe('Load Display Value', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ObjectAPIClient.executeRequest;
            ObjectAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/object/Ticket/3/displayvalue`);
                const response = { displayValue: 'Test-Ticket' };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            ObjectAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request for resource /object/Ticket/3/displayvalue', async () => {
            const value = await ObjectAPIClient.loadDisplayValue(KIXObjectType.TICKET, 3);
            expect(value).equals('Test-Ticket');
        });
    });

    describe('Load Display Value from cache', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ObjectAPIClient.executeRequest;
            ObjectAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(true).false;
                return null;
            };
        });

        after(() => {
            ObjectAPIClient.executeRequest = originalExecRequest;
            BrowserCacheService.getInstance().clear();
        });

        it('Should execute a GET request for resource /object/Ticket/3/displayvalue', async () => {
            const value = await ObjectAPIClient.loadDisplayValue(KIXObjectType.TICKET, 3);
            expect(value).equals('Test-Ticket');
        });
    });

    describe('Load Display Value with error response', () => {
        let originalExecRequest;

        before(() => {
            BrowserCacheService.getInstance().clear();
            originalExecRequest = ObjectAPIClient.executeRequest;
            ObjectAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/object/Ticket/3/displayvalue`);
                return Response.error();
            };
        });

        after(() => {
            ObjectAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request for resource /object/Ticket/3/displayvalue', async () => {
            const value = await ObjectAPIClient.loadDisplayValue(KIXObjectType.TICKET, 3);
            expect(value).equals('');
        });
    });

    describe('Load Display Value with response wich contains no displayValue', () => {
        let originalExecRequest;

        before(() => {
            BrowserCacheService.getInstance().clear();
            originalExecRequest = ObjectAPIClient.executeRequest;
            ObjectAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/object/Ticket/3/displayvalue`);
                const response = { otherText: 'Test-Ticket' };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            ObjectAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request for resource /object/Ticket/3/displayvalue', async () => {
            const value = await ObjectAPIClient.loadDisplayValue(KIXObjectType.TICKET, 3);
            expect(value).equals('');
        });
    });

    describe('Load Display Value with response wich trigger json parse error', () => {
        let originalExecRequest;

        before(() => {
            BrowserCacheService.getInstance().clear();
            originalExecRequest = ObjectAPIClient.executeRequest;
            ObjectAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/object/Ticket/3/displayvalue`);
                return new Response("[{\}}}}}]");
            };
        });

        after(() => {
            ObjectAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request for resource /object/Ticket/3/displayvalue', async () => {
            await ObjectAPIClient.loadDisplayValue(KIXObjectType.TICKET, 3)
                .then(() => expect(true).false)
                .catch(() => expect(true).true);

        });
    });
});