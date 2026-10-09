/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* eslint-disable max-lines-per-function */
/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AuthenticationService } from '../../../../server/services/AuthenticationService';
import { ConfigurationService } from '../../../../server/services/ConfigurationService';
import { RequestMethod } from '../../../../server/model/rest/RequestMethod';
import { CacheService } from './cache';
import { OptionsResponse } from '../../../../server/model/rest/OptionsResponse';
import { LoggingService } from '../../../../server/services/LoggingService';
import { Error } from '../../../../server/model/Error';
import { KIXObjectType } from '../../model/kix/KIXObjectType';
import { User } from '../../modules/user/model/User';
import { PermissionError } from '../../modules/user/model/PermissionError';
import { AxiosAdapter, AxiosError, AxiosResponse } from 'axios';
import { SocketAuthenticationError } from '../../../../server/model/SocketAuthenticationError';
import { RequestCounter } from '../../../../server/services/RequestCounter';
import { HTTPResponse } from './HTTPResponse';
import { Agent, IncomingHttpHeaders } from 'http';
import http from 'http';
import https from 'https';
import { HTTPRequestLogger } from '../../../../server/services/HTTPRequestLogger';
import { Role } from '../../modules/user/model/Role';
import { KIXObjectServiceRegistry } from './KIXObjectServiceRegistry';
import { ObjectResponse } from './ObjectResponse';
import { UserType } from '../../modules/user/model/UserType';
import { IdService } from '../../model/IdService';

export class HttpService {

    private static INSTANCE: HttpService;

    public static getInstance(): HttpService {
        if (!HttpService.INSTANCE) {
            HttpService.INSTANCE = new HttpService();
        }
        return HttpService.INSTANCE;
    }

    /**
     * Destroys the shared http.Agent if the service instance has been created.
     * Intended to be called on graceful shutdown. It does not create the
     * instance if it does not exist yet, so a shutdown of a process that never
     * used the service stays a no-op.
     */
    public static destroyInstance(): void {
        if (HttpService.INSTANCE) {
            HttpService.INSTANCE.destroyAgent();
        }
    }

    private axios: AxiosAdapter;
    private apiURL: string;
    private httpAgent: Agent;
    private requestPromises: Map<string, Promise<any>> = new Map();

    private constructor() {
        CacheService.getInstance().adddIgnorePrefixes(['USER_ROLE_IDS']);
        this.apiURL = ConfigurationService.getEnvString('BACKEND_API_URL');
        this.axios = require('axios');
        this.httpAgent = this.createHttpAgent();
    }

    /**
     * Creates the single shared http.Agent for the whole process lifetime.
     *
     * A per-request agent (the previous behaviour) leaks sockets: keepAlive
     * keeps the sockets of each throw-away agent open, the agents are never
     * destroyed, and file descriptors are exhausted (EMFILE) over time.
     * With one shared agent, connections to the backend are pooled and
     * reused, which is the intended benefit of keepAlive.
     */
    private createHttpAgent(): Agent {
        const isHttps = this.apiURL?.startsWith('https://');
        const options: { [key: string]: any } = {
            keepAlive: true,
            keepAliveMsecs: 1000,
            maxSockets: 50,
            maxTotalSockets: 100,

            // Idle timeout must stay below the idle timeout of the backend /
            // load balancer, otherwise reused sockets may already be closed by
            // the peer and fail with ECONNRESET / socket hang up.
            timeout: 55000
        };
        if (isHttps) {
            options.maxCachedSessions = 20;
        }
        const agent: Agent = isHttps
            ? new https.Agent(options)
            : new http.Agent(options);
        return agent;
    }

    /**
     * Destroys the shared agent. Call on graceful shutdown so pooled
     * sockets do not keep the process alive.
     */
    private destroyAgent(): void {
        if (this.httpAgent) {
            this.httpAgent.destroy();
            this.httpAgent = undefined;
        }
    }

    public async setUserRoleIds(user: User, userType?: string): Promise<number[] | null> {
        if (!user) {
            return null;
        }

        const requestKey = `${KIXObjectType.CURRENT_USER}-${KIXObjectType.ROLE}-${user.UserID}`;
        let requestPromise;
        if (this.requestPromises.has(requestKey)) {
            requestPromise = this.requestPromises.get(requestKey);
        }
        else {
            requestPromise = (async (): Promise<ObjectResponse<Role>> => {
                try {
                    const userRoleIds = user.RoleIDs ? [...user.RoleIDs].sort() : [];
                    const beToken = ConfigurationService.getBackendAPIToken();
                    const roleService = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.ROLE);
                    const roleResponse = await roleService.loadObjects<Role>(
                        beToken, 'HTTPService', KIXObjectType.ROLE, userRoleIds, null, null, false
                    ).catch((e): ObjectResponse<Role> => {
                        LoggingService.getInstance().error('setUserRoleIds: role load failed', e);
                        return new ObjectResponse<Role>();
                    });
                    return roleResponse;
                } catch (e) {
                    LoggingService.getInstance().error('setUserRoleIds: role load failed', e);
                    return new ObjectResponse<Role>();
                } finally {
                    this.requestPromises.delete(requestKey);
                }
            })();

            this.requestPromises.set(requestKey, requestPromise);
        }

        const loadedRoles = await requestPromise.catch(() => {
            return null;
        });

        let typeRoleIds: number[] | null = null;
        Object.values(UserType).forEach((ut) => {
            if (
                userType === null
                || userType === undefined
                || userType === ut
            ) {
                const usageContext = ut === UserType.AGENT ? 1 : 2;
                const contextRoles = loadedRoles?.objects?.filter(
                    (r) => r.UsageContext === usageContext || r.UsageContext === 3
                );
                const roleIds = contextRoles?.map((cr) => cr.ID);
                if (Array.isArray(roleIds) && roleIds.length > 0) {
                    CacheService.getInstance().set(
                        HttpService.roleIdsCacheKey(user.UserID, ut), roleIds, 'USER_ROLE_IDS'
                    );

                    if (userType === ut) {
                        typeRoleIds = roleIds;
                    }
                }
            }
        });

        return typeRoleIds;
    }

    public async get<T>(
        resource: string, queryParameters: any, token: string, clientRequestId: string,
        cacheKeyPrefix: string = '', useCache: boolean = true, useToken?: boolean
    ): Promise<HTTPResponse<T>> {
        const options = {
            method: RequestMethod.GET,
            params: queryParameters
        };

        let cacheKey: string;
        let promiseCacheKey: string;
        if (useCache) {
            cacheKey = await this.buildCacheKey(resource, queryParameters, token, useToken);

            if (cacheKey === null) {
                useCache = false;
            }
            else {
                const cachedObject = await CacheService.getInstance().get(cacheKey, cacheKeyPrefix);
                if (cachedObject) {
                    return cachedObject;
                }
                promiseCacheKey = `${cacheKeyPrefix};${cacheKey}`;
            }
        }

        if (useCache && this.requestPromises.has(promiseCacheKey)) {
            return this.requestPromises.get(promiseCacheKey);
        }

        const requestPromise = this.executeRequest<HTTPResponse>(resource, token, clientRequestId, options);
        if (useCache) {
            this.requestPromises.set(promiseCacheKey, requestPromise);
        }

        RequestCounter.getInstance().setPendingHTTPRequestCount(this.requestPromises.size, true);

        const response = await requestPromise.catch((error) => {
            if (useCache) {
                this.requestPromises.delete(promiseCacheKey);
            }
            RequestCounter.getInstance().setPendingHTTPRequestCount(this.requestPromises.size);
            throw error;
        });

        if (useCache) {
            this.requestPromises.delete(promiseCacheKey);
        }

        RequestCounter.getInstance().setPendingHTTPRequestCount(this.requestPromises.size);

        if (useCache) {
            CacheService.getInstance().set(cacheKey, response, cacheKeyPrefix);
        }

        return response;
    }

    public async post<T = any>(
        resource: string, content: any, token: string, clientRequestId: string, cacheKeyPrefix: string = '',
        logError: boolean = true, relevantOrganisationId?: number, headers?: IncomingHttpHeaders
    ): Promise<T> {
        const options: any = {
            method: RequestMethod.POST,
            data: content,
            params: { RelevantOrganisationID: relevantOrganisationId }
        };


        const response = await this.executeRequest(resource, token, clientRequestId, options, logError, headers);
        await CacheService.getInstance().deleteKeys(cacheKeyPrefix).catch(() => null);
        return response?.data;
    }

    public async patch<T>(
        resource: string, content: any, token: string, clientRequestId: string, cacheKeyPrefix: string = '',
        relevantOrganisationId: number
    ): Promise<T> {
        const options: any = {
            method: RequestMethod.PATCH,
            data: content,
            params: { RelevantOrganisationID: relevantOrganisationId }
        };

        const response = await this.executeRequest(resource, token, clientRequestId, options);
        await CacheService.getInstance().deleteKeys(cacheKeyPrefix);
        return response?.data;
    }

    public async delete<T>(
        resources: string[], token: string, clientRequestId: string, cacheKeyPrefix: string = '',
        logError: boolean = true
    ): Promise<Error[]> {
        const options: any = {
            method: RequestMethod.DELETE,
        };

        const errors = [];
        const executePromises = [];
        resources.forEach((resource) => executePromises.push(
            this.executeRequest(resource, token, clientRequestId, options, logError)
                .catch((error: Error) => errors.push(error))
        ));

        await Promise.all(executePromises);
        await CacheService.getInstance().deleteKeys(cacheKeyPrefix);
        return errors;
    }

    public async options(
        token: string, resource: string, content: any, clientRequestId: string, collection: boolean
    ): Promise<OptionsResponse> {
        const options: any = {
            method: RequestMethod.OPTIONS,
            data: content
        };

        let cacheId = await this.buildCacheId(token);
        let useCache = true;
        if (cacheId === null) {
            cacheId = IdService.generateDateBasedId('options-');
            useCache = false;
        }

        const cacheKey = cacheId + resource;
        const cacheType = collection === null || typeof collection === 'undefined' || collection
            ? 'OPTION_COLLECTION'
            : RequestMethod.OPTIONS;

        if (useCache) {
            const cachedObject = await CacheService.getInstance().get(cacheKey, cacheType);
            if (cachedObject) {
                return cachedObject;
            }
        }

        if (!this.requestPromises.has(cacheKey)) {
            this.requestPromises.set(
                cacheKey,
                this.executeRequest(
                    resource, token, clientRequestId, options, true
                )
            );
        }

        const request = this.requestPromises.get(cacheKey);
        const response = await request.catch((e) => {
            this.requestPromises.delete(cacheKey);
            throw e;
        });

        const optionsResponse = new OptionsResponse(response.headers, response.data);

        if (useCache) {
            CacheService.getInstance().set(cacheKey, optionsResponse, cacheType);
        }
        this.requestPromises.delete(cacheKey);

        return optionsResponse;
    }

    private async executeRequest<T = AxiosResponse>(
        resource: string, token: string, clientRequestId: string, options: any,
        logError: boolean = true, headers?: IncomingHttpHeaders
    ): Promise<T> {
        const backendToken = AuthenticationService.getInstance().getBackendToken(token);

        if (token && !backendToken) {
            throw new SocketAuthenticationError('Invalid Token!');
        }

        // extend options
        options.baseURL = this.apiURL;
        options.url = this.buildRequestUrl(resource);

        options.headers = headers || {};
        options.headers['Authorization'] = 'Token ' + backendToken;
        options.headers['KIX-Request-ID'] = clientRequestId ? clientRequestId : '';
        options.headers['KIX-Request-Timestamp'] = Date.now() / 1000;

        options.maxBodyLength = Infinity;
        options.maxContentLength = Infinity;

        let parameter = '';
        if (options.method === 'GET') {
            parameter = ' ' + JSON.stringify(options.params);
        } else if (options.method === 'POST' || options.method === 'PATCH') {
            delete options.headers['content-length'];

            if (typeof options.data === 'object') {
                const body = this.getPreparedBody(options.data);
                parameter = ' ' + JSON.stringify(body);
            } else {
                parameter = ' ' + JSON.stringify(options.data);
            }
            parameter = parameter.replace('\\n', '\n');
        }

        // start profiling
        const profileTaskId = HTTPRequestLogger.getInstance().start(
            options.method, resource, parameter, clientRequestId
        );

        options.httpAgent = this.httpAgent;

        let response: AxiosResponse | HTTPResponse = await this.axios(options).catch((error: AxiosError) => {

            // do not log everything, only if really needed (debug)
            if (logError && LoggingService.getInstance().isDebug()) {
                try {
                    LoggingService.getInstance().debug(
                        `Error during HTTP (${resource}) ${options.method} request.`,
                        error.toJSON ? error.toJSON() : error
                    );
                } catch (logginError) {
                    console.error(error);
                }
            }
            HTTPRequestLogger.getInstance().stop(profileTaskId, error);
            if (error?.response?.status === 403) {
                throw new PermissionError(this.createError(error, logError), resource, options.method);
            } else if (error?.response?.status === 401) {
                throw new SocketAuthenticationError('Invalid Token!');
            } else {
                throw this.createError(error, logError);
            }
        });

        HTTPRequestLogger.getInstance().stop(profileTaskId, response);

        if (options.method === 'GET') {
            const countHeaders: any = {};
            if (response.headers) {
                for (const h in response.headers) {
                    if (h.startsWith('x-total-count-')) {
                        const object = h.toLocaleLowerCase().replace('x-total-count-', '');
                        countHeaders[object] = Number(response.headers[h]) || 0;
                    }
                }
            }

            response = new HTTPResponse(response?.data, countHeaders);
        }

        return response as any;
    }

    private getPreparedBody(body: any): any {
        const newBody = {};
        for (const param in body) {
            if (param.match(/password/i) || param.match(/^UserPw$/)) {
                newBody[param] = '*****';
            } else if (typeof body[param] === 'object') {
                newBody[param] = this.getPreparedBody(body[param]);
            } else {
                newBody[param] = body[param];
            }
        }
        return newBody;
    }

    private buildRequestUrl(resource: string): string {
        let encodedResource = encodeURI(resource);
        encodedResource = encodedResource.replace(/###/g, '%23%23%23');
        return `${this.apiURL}/${encodedResource}`;
    }

    private createError(error: AxiosError, logError: boolean = true): Error {
        const status = error.response?.status;
        if (status === 500) {
            if (logError) {
                LoggingService.getInstance().error(`(${status}) ${error.response?.statusText}`);
            }
            return new Error(error.response.status?.toString(), error.response?.statusText, status);
        } else {
            const backendError = new BackendHTTPError(error);
            if (logError) {
                LoggingService.getInstance().error(
                    `(${status}) ${backendError.error.Code} ${backendError.error.Message}`
                );
            }
            return new Error(backendError.error.Code?.toString(), backendError.error.Message, status);
        }
    }

    private async buildCacheKey(
        resource: string, query: any, token: string, useToken?: boolean
    ): Promise<string | null> {
        let cacheId = token;
        if (!useToken) {
            cacheId = await this.buildCacheId(token);

            if (cacheId === null) {
                return null;
            }
        }
        const ordered = {};

        if (query) {
            Object.keys(query).sort().forEach((k) => {
                ordered[k] = query[k];
            });
        }

        const queryString = JSON.stringify(ordered);
        const key = `${cacheId};${resource};${queryString}`;

        return key;
    }

    private async buildCacheId(token: string): Promise<string | null> {
        if (!token) {
            return null;
        }

        const backendToken = AuthenticationService.getInstance().getBackendToken(token);
        const decodedToken = AuthenticationService.getInstance().decodeToken(backendToken);
        const userId = decodedToken?.UserID;
        const userType = decodedToken?.UserType;

        if (!userId || !userType) {
            return null;
        }

        let roleIds = await CacheService.getInstance().get(
            HttpService.roleIdsCacheKey(userId, userType), 'USER_ROLE_IDS'
        );
        if (Array.isArray(roleIds) && roleIds.length > 0) {
            return roleIds.join(',') + userType;
        }

        const user = await this.getUserByToken(token);
        roleIds = await this.setUserRoleIds(user, userType);
        if (Array.isArray(roleIds) && roleIds.length > 0) {
            return roleIds.join(',') + userType;
        }

        return null;
    }

    private static roleIdsCacheKey(userId: string | number, userType: string): string {
        return `USER_ROLE_IDS_${userId}_${userType}`;
    }


    public async getUserByToken(token: string): Promise<User> {
        const backendToken = AuthenticationService.getInstance().getBackendToken(token);
        const userId = AuthenticationService.getInstance().decodeToken(backendToken)?.UserID;

        const cacheType = `${KIXObjectType.CURRENT_USER}_${userId}`;

        if (userId) {
            const user = await CacheService.getInstance().get(backendToken, cacheType);
            if (user) {
                return user;
            }
        }

        const requestKey = `${KIXObjectType.CURRENT_USER}-${token}`;
        if (this.requestPromises.has(requestKey)) {
            return this.requestPromises.get(requestKey);
        }

        const requestPromise = new Promise<User>(async (resolve, reject) => {
            const params = {
                'include': 'Preferences,RoleIDs,Contact,DynamicFields'
            };

            const options: any = { method: RequestMethod.GET, params };

            const uri = 'session/user';
            options.url = this.buildRequestUrl(uri);
            options.headers = {
                'Authorization': 'Token ' + backendToken,
                'KIX-Request-ID': ''
            };
            options.httpAgent = this.httpAgent;

            // start profiling
            const profileTaskId = HTTPRequestLogger.getInstance().start(
                options.method, uri, JSON.stringify(params), userId
            );

            const response = await this.axios(options)
                .catch((error: AxiosError) => {
                    LoggingService.getInstance().error(
                        `Error during HTTP (${uri}) ${options.method} request.`, error
                    );
                    HTTPRequestLogger.getInstance().stop(profileTaskId, error);
                    if (error.response?.status === 403) {
                        throw new PermissionError(this.createError(error), uri, options.method);
                    } else {
                        throw this.createError(error);
                    }
                });

            const user = response.data['User'];
            CacheService.getInstance().set(backendToken, user, cacheType);
            HTTPRequestLogger.getInstance().stop(profileTaskId, response);
            this.requestPromises.delete(requestKey);
            resolve(user);
        });

        this.requestPromises.set(requestKey, requestPromise);

        const loadedUser = await requestPromise.catch(() => {
            this.requestPromises.delete(requestKey);
            return null;
        });
        return loadedUser;
    }

    public getPendingRequestCount(): number {
        return this.requestPromises.size;
    }
}

class BackendHTTPError {

    public status: number;

    public error: {
        Code: number,
        Message: string
    };

    public constructor(error: any) {
        const data = error?.response?.data;
        this.error = { Code: data?.Code, Message: data?.Message };
        this.status = error?.response?.status;
    }

}
