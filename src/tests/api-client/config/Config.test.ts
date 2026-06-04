import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { ConfigAPIClient } from '../../../frontend-applications/agent-portal/api-client/config/Config';
import { RequestMethod } from '../../../server/model/rest/RequestMethod';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Config', () => {

    describe('Rebuild Configuration', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = ConfigAPIClient.executeRequest;
            ConfigAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.POST);
                expect(resource).equals('/config');
                return new Response(null);
            };
        });

        after(() => {
            ConfigAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a POST request to resource /config', async () => {
            await ConfigAPIClient.rebuildConfiguration();
        });

    });

});