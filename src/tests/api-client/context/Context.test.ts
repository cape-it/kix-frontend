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
import { ContextConfiguration } from '../../../frontend-applications/agent-portal/model/configuration/ContextConfiguration';
import { ContextAPIClient } from '../../../frontend-applications/agent-portal/api-client/context/Context';
import { ContextPreference } from '../../../frontend-applications/agent-portal/model/ContextPreference';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Context', () => {

    describe('Load Context Configuration', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/context/12345/configuration');
                const response = { configuration: new ContextConfiguration('test-context', 'TestContext', null, null) };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /context/12345/configuration', async () => {
            const config = await ContextAPIClient.loadContextConfiguration('12345');
            expect(config).not.undefined;
            expect(config.id).equals('test-context');
        });
    });

    describe('Load Context Configurations for application', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string, body: any, query: any): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/context/configurations');
                expect(query?.application).equals('agent-portal')
                const response = { configurations: [new ContextConfiguration('test-context', 'TestContext', null, null)] };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /context/configurations?application=agent-portal', async () => {
            const configurations = await ContextAPIClient.loadContextConfigurations('agent-portal');
            expect(configurations).not.undefined;
            expect(configurations.length).equals(1);
            expect(configurations[0].id).equals('test-context');
        });
    });

    describe('Rebuild configuration cache', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string, body: any, query: any): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/context/configurations');
                return new Response(null);
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /context/configurations', async () => {
            await ContextAPIClient.rebuildConfiguration();
        });
    });

    describe('Load Stored Contexts', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string, body: any, query: any): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/context/store');
                const response = { contextList: [new ContextPreference('test-instance', 1, 'test-context')] };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /context/store', async () => {
            const preferences = await ContextAPIClient.loadStoredContexts();
            expect(preferences).not.undefined;
            expect(preferences.length).equals(1);
            expect(preferences[0].instanceId).equals('test-instance');
        });
    });

    describe('Store context', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string, body: any, query: any): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/context/store');
                expect(body).not.undefined;
                expect(body).instanceOf(ContextPreference);
                return new Response(null);
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /context/store', async () => {
            await ContextAPIClient.storeContext(new ContextPreference('test-instance', 2, 'test-context'));
        });
    });

    describe('Delete stored context', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = ContextAPIClient.executeRequest;
            ContextAPIClient.executeRequest = async (method: string, resource: string, body: any, query: any): Promise<Response> => {
                expect(method).equals(RequestMethod.DELETE);
                expect(resource).equals('/context/store/123456');
                return new Response(null);
            };
        });

        after(() => {
            ContextAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a DELETE request to resource /context/store', async () => {
            await ContextAPIClient.removeStoredContext('123456');
        });
    });
});