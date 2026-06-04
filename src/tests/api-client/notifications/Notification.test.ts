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
import { NotificationsAPIClient } from '../../../frontend-applications/agent-portal/api-client/notifications/NotificationsAPIClient';
import { UserType } from '../../../frontend-applications/agent-portal/modules/user/model/UserType';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Notifications', () => {

    describe('Load Notifications', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = NotificationsAPIClient.executeRequest;
            NotificationsAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/notifications/${UserType.AGENT}`);
                const response = [];
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            NotificationsAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /notifications/agent', async () => {
            const notifications = await NotificationsAPIClient.loadNotifications(UserType.AGENT);
            expect(notifications).not.undefined;
            expect(Array.isArray(notifications)).true;
        });
    });

    describe('Load Notifications', () => {
        let originalExecRequest;

        before(() => {
            originalExecRequest = NotificationsAPIClient.executeRequest;
            NotificationsAPIClient.executeRequest = async (method: string, resource: string): Promise<Response> => {
                expect(method).equals(RequestMethod.GET);
                expect(resource).equals(`/notifications/prelogin/${UserType.AGENT}`);
                const response = [];
                return new Response(JSON.stringify(response));
            };
        });

        after(() => {
            NotificationsAPIClient.executeRequest = originalExecRequest;
        });

        it('Should execute a GET request to resource /notifications/prelogin/agent', async () => {
            const notifications = await NotificationsAPIClient.loadPreLoginNotifications(UserType.AGENT);
            expect(notifications).not.undefined;
            expect(Array.isArray(notifications)).true;
        });
    });

});