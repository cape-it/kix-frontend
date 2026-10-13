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

import { FormAPIClient } from '../../../frontend-applications/agent-portal/api-client/config/Form';
import { RequestMethod } from '../../../server/model/rest/RequestMethod';
import { FormConfiguration } from '../../../frontend-applications/agent-portal/model/configuration/FormConfiguration';
import { FormContext } from '../../../frontend-applications/agent-portal/model/configuration/FormContext';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Form', () => {

    describe('Load Form Configurations', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = FormAPIClient.executeRequest;
            FormAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/config/forms');
                const response = { formConfigurations: [] };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            FormAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /config/forms', async () => {
            const configurations = await FormAPIClient.loadFormConfigurations();
            expect(configurations).not.undefined;
            expect(configurations).empty;
        });

    });

    describe('Load Form Configuration with id', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = FormAPIClient.executeRequest;
            FormAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/config/forms/123');
                const response = { formConfiguration: new FormConfiguration('test-form', 'Testform', [], null) };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            FormAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /config/forms/123', async () => {
            const configuration = await FormAPIClient.loadFormConfiguration('123');
            expect(configuration).not.undefined;
            expect(configuration.id).equals('test-form');
        });

    });

    describe('Load Form Configurations by context', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = FormAPIClient.executeRequest;
            FormAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals('/config/forms/context');

                const formIdsWithContext: Array<[FormContext, string, string]> = [
                    [FormContext.EDIT, 'test-form', 'testform']
                ];

                const response = { formIdsWithContext };
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            FormAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /config/forms/context', async () => {
            const configurations = await FormAPIClient.loadFormConfigurationsByContext()
            expect(configurations).not.undefined;
            expect(configurations.length).equals(1);
            expect(configurations[0][0]).equals(FormContext.EDIT);
        });

    });

});