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