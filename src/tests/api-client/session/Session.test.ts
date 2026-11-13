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

import { SessionAPIClient } from '../../../frontend-applications/agent-portal/api-client/session/Session';
import { BrowserCacheService } from '../../../frontend-applications/agent-portal/modules/base-components/webapp/core/CacheService';
import { ClientStorageService } from '../../../frontend-applications/agent-portal/modules/base-components/webapp/core/ClientStorageService';
import { WindowListener } from '../../../frontend-applications/agent-portal/modules/base-components/webapp/core/WindowListener';
import { LoginResult } from '../../../frontend-applications/agent-portal/modules/base-components/model/LoginResult';
import { User } from '../../../frontend-applications/agent-portal/modules/user/model/User';
import { RequestMethod } from '../../../server/model/rest/RequestMethod';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('SessionAPIClient', () => {

    let originalExecuteRequest: typeof SessionAPIClient.executeRequest;
    let requestLog: Array<{ method: RequestMethod; url: string; body?: any; query?: any }> = [];
    let mockResponse: any = null;

    beforeEach(() => {
        originalExecuteRequest = SessionAPIClient.executeRequest;
        requestLog = [];
        mockResponse = { status: 200, json: async () => ({}) };

        SessionAPIClient.executeRequest = (async (
            method: RequestMethod, relativeUrl: string,
            body?: any, query?: any, objectIds?: Array<string | number>,
            controller?: AbortController, handleError: boolean = true
        ): Promise<any> => {
            requestLog.push({ method, url: relativeUrl, body, query });
            return mockResponse;
        }) as any;

        BrowserCacheService.getInstance().clear();
    });

    afterEach(() => {
        SessionAPIClient.executeRequest = originalExecuteRequest;
        delete (global as any).window;
        BrowserCacheService.getInstance().clear();
    });

    describe('login', () => {

        it('should return a successful LoginResult on 201 without redirect for fakeLogin', async () => {
            mockResponse = {
                status: 201,
                json: async () => ({ redirectUrl: '/dashboard' })
            };

            const result = await SessionAPIClient.login('user', 'pass', 'token', '/redirect', undefined, true);

            expect(result).instanceOf(LoginResult);
            expect(result.success).true;
            expect(requestLog.length).equals(1);
            expect(requestLog[0].method).equals(RequestMethod.POST);
            expect(requestLog[0].url).equals('/session');
        });

        it('should redirect to the redirectUrl on 201 for a real login', async () => {
            (global as any).window = { location: { href: '' } };
            mockResponse = {
                status: 201,
                json: async () => ({ redirectUrl: '/dashboard' })
            };

            const result = await SessionAPIClient.login('user', 'pass', 'token', '/redirect', undefined, false);

            expect(result.success).true;
            expect((global as any).window.location.href).equals('/dashboard');
        });

        it('should redirect to / when no redirectUrl is returned', async () => {
            (global as any).window = { location: { href: '' } };
            mockResponse = {
                status: 201,
                json: async () => ({})
            };

            await SessionAPIClient.login('user', 'pass', 'token', '/redirect', undefined, false);

            expect((global as any).window.location.href).equals('/');
        });

        it('should return a failed LoginResult on a non-201 response', async () => {
            mockResponse = { status: 401, json: async () => ({}) };

            const result = await SessionAPIClient.login('user', 'wrong', 'token', '/redirect', undefined, true);

            expect(result).instanceOf(LoginResult);
            expect(result.success).false;
        });

    });

    describe('logout', () => {

        it('should remove the browser listener and redirect to auth on 204', async () => {
            let removedListener = false;
            let replacedUrl: string = null;

            const originalRemove = WindowListener.getInstance().removeBrowserListener;
            WindowListener.getInstance().removeBrowserListener = () => { removedListener = true; };

            const originalBaseRoute = ClientStorageService.getBaseRoute;
            ClientStorageService.getBaseRoute = () => 'my-base';

            (global as any).window = { location: { replace: (url: string) => { replacedUrl = url; } } };
            mockResponse = { status: 204, json: async () => ({}) };

            await SessionAPIClient.logout();

            WindowListener.getInstance().removeBrowserListener = originalRemove;
            ClientStorageService.getBaseRoute = originalBaseRoute;

            expect(removedListener).true;
            expect(replacedUrl).equals('my-base/auth');
            expect(requestLog[0].method).equals(RequestMethod.DELETE);
            expect(requestLog[0].url).equals('/session');
        });

        it('should not redirect on a non-204 response', async () => {
            let removedListener = false;
            let replacedUrl: string = null;

            const originalRemove = WindowListener.getInstance().removeBrowserListener;
            WindowListener.getInstance().removeBrowserListener = () => { removedListener = true; };

            (global as any).window = { location: { replace: (url: string) => { replacedUrl = url; } } };
            mockResponse = { status: 200, json: async () => ({}) };

            await SessionAPIClient.logout();

            WindowListener.getInstance().removeBrowserListener = originalRemove;

            expect(removedListener).false;
            expect(replacedUrl).null;
        });

    });

    describe('validateToken', () => {

        it('should return true on 200', async () => {
            mockResponse = { status: 200, json: async () => ({}) };
            const valid = await SessionAPIClient.validateToken();
            expect(valid).true;
            expect(requestLog[0].url).equals('/session/validatetoken');
        });

        it('should return false on 401', async () => {
            mockResponse = { status: 401, json: async () => ({}) };
            const valid = await SessionAPIClient.validateToken();
            expect(valid).false;
        });

    });

    describe('checkPermissions', () => {

        it('should return true without a request for empty permissions', async () => {
            const result = await SessionAPIClient.checkPermissions([]);
            expect(result).true;
            expect(requestLog.length).equals(0);
        });

        it('should return true on 200', async () => {
            mockResponse = { status: 200, json: async () => ({}) };
            const result = await SessionAPIClient.checkPermissions([{ componentId: 'system/config', permissions: ['read'] }] as any);
            expect(result).true;
            expect(requestLog[0].url).equals('/session/permissioncheck');
        });

        it('should return false on 403', async () => {
            mockResponse = { status: 403, json: async () => ({}) };
            const result = await SessionAPIClient.checkPermissions([{ componentId: 'system/config', permissions: ['write'] }] as any);
            expect(result).false;
        });

        it('should use the cache for repeated identical permission checks', async () => {
            mockResponse = { status: 200, json: async () => ({}) };
            const permissions = [{ componentId: 'system/config', permissions: ['read'] }] as any;

            await SessionAPIClient.checkPermissions(permissions);
            await SessionAPIClient.checkPermissions(permissions);

            expect(requestLog.length).equals(1);
        });

    });

    describe('getCurrentUser', () => {

        it('should load and return the current user', async () => {
            mockResponse = {
                status: 200,
                json: async () => ({ user: { UserID: 1, Login: 'testuser' } })
            };

            const user = await SessionAPIClient.getCurrentUser();

            expect(user).instanceOf(User);
            expect(requestLog[0].url).equals('/session/user');
        });

        it('should use the cache for repeated calls', async () => {
            mockResponse = {
                status: 200,
                json: async () => ({ user: { UserID: 1, Login: 'testuser' } })
            };

            const user1 = await SessionAPIClient.getCurrentUser();
            const user2 = await SessionAPIClient.getCurrentUser();

            expect(user1).instanceOf(User);
            expect(user2).instanceOf(User);
            expect(requestLog.length).equals(1);
        });

    });

    describe('createUserPasswordResetRequest', () => {

        it('should send a POST request to /password-reset', async () => {
            mockResponse = { status: 200, json: async () => ({}) };

            SessionAPIClient.createUserPasswordResetRequest('testuser');

            expect(requestLog.length).equals(1);
            expect(requestLog[0].method).equals(RequestMethod.POST);
            expect(requestLog[0].url).equals('/password-reset');
        });

    });

});