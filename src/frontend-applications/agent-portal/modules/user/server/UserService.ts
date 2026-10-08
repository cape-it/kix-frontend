/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObjectAPIService } from '../../../server/services/KIXObjectAPIService';
import { KIXObjectServiceRegistry } from '../../../server/services/KIXObjectServiceRegistry';
import { KIXObjectType } from '../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../model/KIXObjectLoadingOptions';
import { KIXObjectSpecificLoadingOptions } from '../../../model/KIXObjectSpecificLoadingOptions';
import { HttpService } from '../../../server/services/HttpService';
import { KIXObjectSpecificCreateOptions } from '../../../model/KIXObjectSpecificCreateOptions';
import { LoggingService } from '../../../../../server/services/LoggingService';
import { PreferencesLoadingOptions } from '../model/PreferencesLoadingOptions';
import { User } from '../model/User';
import { PersonalSettingsProperty } from '../model/PersonalSettingsProperty';
import { SetPreferenceOptions } from '../model/SetPreferenceOptions';
import { UserPreference } from '../model/UserPreference';
import { Error } from '../../../../../server/model/Error';
import { UserProperty } from '../model/UserProperty';
import { FilterCriteria } from '../../../model/FilterCriteria';
import { SearchOperator } from '../../search/model/SearchOperator';
import { KIXObjectProperty } from '../../../model/kix/KIXObjectProperty';
import { KIXObject } from '../../../model/kix/KIXObject';
import { CacheService } from '../../../server/services/cache';
import { ObjectResponse } from '../../../server/services/ObjectResponse';

export class UserService extends KIXObjectAPIService {

    private static INSTANCE: UserService;

    public static getInstance(): UserService {
        if (!UserService.INSTANCE) {
            UserService.INSTANCE = new UserService();
        }
        return UserService.INSTANCE;
    }

    private constructor() {
        super();
        KIXObjectServiceRegistry.registerServiceInstance(this);
    }

    protected RESOURCE_URI: string = this.buildUri('system', 'users');

    public objectType: KIXObjectType | string = KIXObjectType.USER;

    public isServiceFor(kixObjectType: KIXObjectType | string): boolean {
        return kixObjectType === KIXObjectType.USER
            || kixObjectType === KIXObjectType.USER_PREFERENCE
            || kixObjectType === KIXObjectType.CURRENT_USER;
    }

    public getObjectClass(objectType: KIXObjectType | string): new (object: KIXObject) => KIXObject {
        let objectClass;

        if (objectType === KIXObjectType.USER) {
            objectClass = User;
        } else if (objectType === KIXObjectType.USER_PREFERENCE) {
            objectClass = UserPreference;
        }
        return objectClass;
    }

    public async loadDisplayValue(objectType: KIXObjectType | string, objectId: string | number): Promise<string> {
        const loadingOptions = new KIXObjectLoadingOptions();
        loadingOptions.includes = [UserProperty.CONTACT];
        return await super.loadDisplayValue(objectType, objectId, loadingOptions);
    }

    public async loadObjects<T>(
        token: string, clientRequestId: string, objectType: KIXObjectType | string, objectIds: Array<number | string>,
        loadingOptions: KIXObjectLoadingOptions, objectLoadingOptions: KIXObjectSpecificLoadingOptions
    ): Promise<ObjectResponse<T>> {

        let objectResponse = new ObjectResponse();
        if (objectType === KIXObjectType.USER) {
            objectResponse = await super.load(
                token, KIXObjectType.USER, this.RESOURCE_URI, loadingOptions, objectIds, KIXObjectType.USER,
                clientRequestId, User
            );
        } else if (objectType === KIXObjectType.USER_PREFERENCE) {
            let uri = this.buildUri('session', 'user', 'preferences');
            const preferenceOptions = (objectLoadingOptions as PreferencesLoadingOptions);
            if (preferenceOptions && preferenceOptions.userId) {
                uri = this.buildUri(this.RESOURCE_URI, preferenceOptions.userId, 'preferences');
            }

            objectResponse = await super.load(
                token, KIXObjectType.USER_PREFERENCE, uri, loadingOptions, objectIds, KIXObjectType.USER_PREFERENCE,
                clientRequestId, UserPreference
            );
        }

        return objectResponse as ObjectResponse<T>;
    }

    public getUserByToken(token: string): Promise<User> {
        return HttpService.getInstance().getUserByToken(token);
    }

    public async createObject(
        token: string, clientRequestId: string, objectType: KIXObjectType | string, parameter: Array<[string, any]>,
        createOptions?: KIXObjectSpecificCreateOptions
    ): Promise<string | number> {
        if (objectType === KIXObjectType.USER) {

            const preferences = this.getParameterValue(parameter, UserProperty.PREFERENCES) || [];

            const createParameter = parameter.filter((p) =>
                p[0] !== PersonalSettingsProperty.USER_LANGUAGE &&
                p[0] !== PersonalSettingsProperty.MY_QUEUES &&
                p[0] !== PersonalSettingsProperty.NOTIFICATIONS &&
                p[0] !== UserProperty.PREFERENCES
            );

            const userLanguage = parameter.find((p) => p[0] === PersonalSettingsProperty.USER_LANGUAGE);
            if (userLanguage) {
                preferences.push({ ID: PersonalSettingsProperty.USER_LANGUAGE, Value: userLanguage[1] });
            }

            const myQueues = parameter.find((p) => p[0] === PersonalSettingsProperty.MY_QUEUES);
            if (myQueues) {
                preferences.push({ ID: PersonalSettingsProperty.MY_QUEUES, Value: myQueues[1] });
            }

            const notifications = parameter.find((p) => p[0] === PersonalSettingsProperty.NOTIFICATIONS);
            if (notifications) {
                preferences.push({ ID: PersonalSettingsProperty.NOTIFICATIONS, Value: notifications[1] });
            }

            createParameter.push([UserProperty.PREFERENCES, preferences]);

            const id = await super.executeUpdateOrCreateRequest(
                token, clientRequestId, createParameter, this.RESOURCE_URI, this.objectType, 'UserID', true
            );

            return id;
        } else if (objectType === KIXObjectType.USER_PREFERENCE) {
            let uri = this.buildUri('session', 'user', 'preferences');
            if (createOptions && !(createOptions as SetPreferenceOptions).bySession) {
                const userId = (createOptions as SetPreferenceOptions).userId;
                if (userId) {
                    uri = this.buildUri(this.RESOURCE_URI, userId, 'preferences');
                }
            }

            return await super.executeUpdateOrCreateRequest(
                token, clientRequestId, parameter, uri, objectType, 'UserPreferenceID', true
            );

        }
    }

    public async updateObject(
        token: string, clientRequestId: string, objectType: KIXObjectType | string,
        parameter: Array<[string, any]>, objectId: number | string,
        updateOptions?: KIXObjectSpecificCreateOptions
    ): Promise<string | number> {
        if (objectType === KIXObjectType.USER) {
            const userPassword = this.getParameterValue(parameter, UserProperty.USER_PASSWORD);
            if (!userPassword || userPassword === '') {
                parameter = parameter.filter((p) => p[0] !== UserProperty.USER_PASSWORD);
            }

            const updateParameter = parameter.filter((p) =>
                p[0] !== PersonalSettingsProperty.USER_LANGUAGE &&
                p[0] !== PersonalSettingsProperty.MY_QUEUES &&
                p[0] !== PersonalSettingsProperty.NOTIFICATIONS &&
                p[0] !== UserProperty.ROLE_IDS &&
                p[0] !== UserProperty.PREFERENCES
            );

            const userId = Number(objectId);

            const preferences = this.getParameterValue(parameter, UserProperty.PREFERENCES) || [];

            const userLanguage = parameter.find((p) => p[0] === PersonalSettingsProperty.USER_LANGUAGE);
            if (userLanguage) {
                preferences.push({ ID: PersonalSettingsProperty.USER_LANGUAGE, Value: userLanguage[1] });
            }

            const myQueues = parameter.find((p) => p[0] === PersonalSettingsProperty.MY_QUEUES);
            if (myQueues) {
                preferences.push({ ID: PersonalSettingsProperty.MY_QUEUES, Value: myQueues[1] });
            }

            const notifications = parameter.find((p) => p[0] === PersonalSettingsProperty.NOTIFICATIONS);
            if (notifications) {
                preferences.push({ ID: PersonalSettingsProperty.NOTIFICATIONS, Value: notifications[1] });
            }

            updateParameter.push([UserProperty.PREFERENCES, preferences]);

            const roleIds = this.getParameterValue(parameter, UserProperty.ROLE_IDS);
            if (roleIds) {
                updateParameter.push([UserProperty.ROLE_IDS, Array.isArray(roleIds) ? roleIds : [roleIds]]);
            }

            const uri = this.buildUri(this.RESOURCE_URI, userId);
            const id = await super.executeUpdateOrCreateRequest(
                token, clientRequestId, updateParameter, uri, this.objectType, 'UserID'
            );

            return id;
        } else if (objectType === KIXObjectType.USER_PREFERENCE) {
            let uri = this.buildUri('session', 'user', 'preferences', objectId);
            if (updateOptions && !(updateOptions as SetPreferenceOptions).bySession) {
                const userId = (updateOptions as SetPreferenceOptions).userId;
                if (userId) {
                    uri = this.buildUri(this.RESOURCE_URI, userId, 'preferences', objectId);
                }
            }
            const id = await super.executeUpdateOrCreateRequest(
                token, clientRequestId, parameter, uri, objectType, 'UserPreferenceID'
            );
            return id;
        } else if (objectType === KIXObjectType.CURRENT_USER) {
            const uri = this.buildUri('session', 'user');
            const id = await super.executeUpdateOrCreateRequest(
                token, clientRequestId, parameter, uri, this.objectType, 'UserID'
            );

            const user = await this.getUserByToken(token);
            CacheService.getInstance().deleteKeys(`${KIXObjectType.CURRENT_USER}_${user.UserID}`);

            return id;
        }
    }

    private async updateUserRoles(
        token: string, clientReqeustId: string, roleIds: number[], userId: number
    ): Promise<void> {
        if (!roleIds) {
            roleIds = [];
        }

        const baseUri = this.buildUri(this.RESOURCE_URI, userId, 'roleids');
        const objectResponse = await this.load<number>(token, null, baseUri, null, null, 'RoleIDs', clientReqeustId, null, false);

        const existingRoleIds = objectResponse?.objects || [];
        const rolesToDelete = existingRoleIds ? existingRoleIds.filter((r) => !roleIds.some((rid) => rid === r)) : [];
        const rolesToCreate = existingRoleIds
            ? roleIds.filter((r) => !existingRoleIds.some((rid) => rid === r))
            : roleIds;

        if (rolesToDelete && rolesToDelete.length) {
            const deleteUris = rolesToDelete.map((roleId) => this.buildUri(baseUri, roleId));
            const errors: Error[] = await this.sendDeleteRequest(token, clientReqeustId, deleteUris, KIXObjectType.USER)
                .catch((error) => [error]);
            errors.forEach((e) => LoggingService.getInstance().error(`${e.Code}: ${e.Message}`, e));
        }

        for (const roleId of rolesToCreate) {
            await this.sendCreateRequest(token, clientReqeustId, baseUri, { RoleID: roleId }, KIXObjectType.USER)
                .catch((error) => LoggingService.getInstance().error(`${error.Code}: ${error.Message}`, error));
        }

    }

    public async setPreferences(
        token: string, clientRequestId: string, parameter: Array<[string, any]>, userId?: number, bySession?: boolean
    ): Promise<void> {
        const objectResponse = await this.loadObjects<UserPreference>(
            token, null, KIXObjectType.USER_PREFERENCE, null, null,
            userId ? new PreferencesLoadingOptions(userId) : null
        );
        const currentPreferences = objectResponse?.objects || [];

        const errors: Error[] = [];

        const options = new SetPreferenceOptions(userId, bySession);

        parameter = parameter.filter((p) =>
            p[0] !== PersonalSettingsProperty.USER_PASSWORD_CONFIRM &&
            p[0] !== PersonalSettingsProperty.USER_TOKEN
        );

        for (const param of parameter) {

            if (param[0] === PersonalSettingsProperty.USER_PASSWORD) {
                if (param[1] !== null && param[1] !== '') {
                    await this.executeUpdateOrCreateRequest(
                        token, clientRequestId, [[UserProperty.USER_PASSWORD, param[1]]],
                        this.buildUri('session', 'user'), KIXObjectType.USER, 'User'
                    );
                }
            } else if (currentPreferences.some((p) => p.ID === param[0])) {
                if (
                    typeof param[1] !== 'undefined' &&
                    param[1] !== null
                ) {
                    await this.updateObject(
                        token, clientRequestId, KIXObjectType.USER_PREFERENCE, [['Value', param[1]]],
                        param[0], options
                    ).catch((error: Error) => {
                        errors.push(error);
                    });
                } else {
                    let uri = this.buildUri('system', 'users', userId, 'preferences', param[0]);
                    if (bySession) {
                        uri = this.buildUri('session', 'user', 'preferences', param[0]);
                    }

                    await this.sendDeleteRequest<void>(token, clientRequestId, [uri], KIXObjectType.USER_PREFERENCE);
                }
            } else {
                if (
                    typeof param[1] !== 'undefined' &&
                    param[1] !== null
                ) {
                    await this.createObject(
                        token, clientRequestId, KIXObjectType.USER_PREFERENCE,
                        [
                            ['ID', param[0]],
                            ['Value', param[1]]
                        ],
                        options
                    ).catch((error: Error) => {
                        errors.push(error);
                    });
                }
            }
        }

        if (errors.length) {
            throw new Error(errors[0].Code, errors.map((e) => e.Message).join('\n'), errors[0].StatusCode);
        }

        if (userId) {
            await CacheService.getInstance().deleteKeys(`${KIXObjectType.CURRENT_USER}_${userId}`);
        }
    }

    public async markObjectAsSeen(
        token: string, clientRequestId: string, objectType: KIXObjectType | string, objectIds: any[]
    ): Promise<void> {
        const parameter: Array<[string, any]> = [
            ['ObjectType', objectType],
            ['IDs', objectIds]
        ];

        await this.executeUpdateOrCreateRequest(
            token, clientRequestId, parameter,
            this.buildUri('session', 'markobjectasseen'), 'MarkObjectAsSeen', null,
            true
        );

        CacheService.getInstance().deleteKeys(objectType);
    }

    public async prepareAPIFilter(criteria: FilterCriteria[], token: string): Promise<FilterCriteria[]> {
        const filterProperties = [
            UserProperty.USAGE_CONTEXT
        ];
        const filterCriteria = criteria.filter((f) => filterProperties.some((fp) => f.property === fp));
        return filterCriteria;
    }

    public async prepareAPISearch(criteria: FilterCriteria[], token: string): Promise<FilterCriteria[]> {
        const searchProperties = [
            UserProperty.USER_LOGIN,
            'Search',
            UserProperty.IS_AGENT,
            UserProperty.IS_CUSTOMER,
            UserProperty.PREFERENCES + '\..*?',
            KIXObjectProperty.VALID_ID,
            UserProperty.USER_ID,
            'UserIDs',
            'IsOutOfOffice'
        ];

        const searchCriteria = criteria.filter(
            (f) => searchProperties.some((sp) => f.property.match(sp)) && f.operator !== SearchOperator.NOT_EQUALS
        );

        await this.setUserID(searchCriteria, token);

        await this.setMyQueues(searchCriteria, token);

        return searchCriteria;
    }

    private async setUserID(criteria: FilterCriteria[], token: string): Promise<void> {
        const user = await UserService.getInstance().getUserByToken(token);

        criteria.forEach(
            (c, cIndex) => {
                if (
                    c.property === UserProperty.USER_ID
                    || c.property === 'UserIDs'
                ) {
                    if (Array.isArray(c?.value)) {
                        c.value.forEach(
                            (cv, cvIndex) => {
                                if (cv === KIXObjectType.CURRENT_USER) {
                                    criteria[cIndex].value[cvIndex] = user.UserID;
                                }
                            }
                        );
                    }
                    else if (c?.value === KIXObjectType.CURRENT_USER) {
                        criteria[cIndex].value = user.UserID;
                    }
                }
            }
        );
    }

    private async setMyQueues(criteria: FilterCriteria[], token: string): Promise<void> {
        const myQueuesCriteria = criteria.find(
            (c) => (
                c.property === (UserProperty.PREFERENCES + '.' + PersonalSettingsProperty.MY_QUEUES)
            )
        );
        if (myQueuesCriteria) {
            if (Array.isArray(myQueuesCriteria.value)) {
                const currentUserIndex = myQueuesCriteria.value.findIndex(
                    (v) => v === KIXObjectType.CURRENT_USER
                );
                if (currentUserIndex !== -1) {
                    myQueuesCriteria.value.splice(currentUserIndex, 1);
                    const myQueuesValue: (string | number)[] = await this.getMyQueues(token);
                    if (myQueuesCriteria.value.length) {
                        myQueuesValue.push(...myQueuesCriteria.value);
                    }
                    myQueuesCriteria.value = myQueuesValue;
                }
            }
            else if (myQueuesCriteria.value === KIXObjectType.CURRENT_USER) {
                myQueuesCriteria.value = await this.getMyQueues(token);
            }
        }
    }

    private async getMyQueues(token: string): Promise<(string | number)[]> {
        const user = await UserService.getInstance().getUserByToken(token);

        const myQueues = user.Preferences.find((p) => p.ID === PersonalSettingsProperty.MY_QUEUES);
        const myQueuesValue = Array.isArray(myQueues?.Value)
            ? [...myQueues.Value]
            : isNaN(Number(myQueues?.Value)) ? [0] : [myQueues?.Value];

        return myQueuesValue;
    }

    public async commitObject(
        token: string, clientRequestId: string, user: User, relevantOrganisationId: number
    ): Promise<string | number> {

        const content = { User: user };
        const create = !(user.UserID > 0);

        let uri = this.RESOURCE_URI;

        if (!create) {
            uri = this.buildUri(this.RESOURCE_URI, user?.UserID);
        }

        const response = await this.sendRequest(
            token, clientRequestId, uri, content, KIXObjectType.CONTACT, create, relevantOrganisationId
        );

        return response.UserID;
    }

    protected async commitObjectTag(
        token: string, clientRequestId: string, parameter: Array<[string, any]>,
        objectType: KIXObjectType | string, objectId: string | number
    ): Promise<void> {
        return;
    }

}
