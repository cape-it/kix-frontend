/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifyRequest } from 'fastify';
import { ConfigurationService } from '../../../../server/services/ConfigurationService';
import { KIXObjectType } from '../../model/kix/KIXObjectType';
import { ObjectIcon } from '../../modules/icon/model/ObjectIcon';
import { SysConfigKey } from '../../modules/sysconfig/model/SysConfigKey';
import { SysConfigOption } from '../../modules/sysconfig/model/SysConfigOption';
import { SysConfigService } from '../../modules/sysconfig/server/SysConfigService';
import { ObjectIconLoadingOptions } from '../model/ObjectIconLoadingOptions';
import { KIXObjectServiceRegistry } from '../services/KIXObjectServiceRegistry';
import { ObjectResponse } from '../services/ObjectResponse';
import { APIHeader } from './APIHeader';
import { TranslationAPIService } from '../../modules/translation/server/TranslationService';

export class APIUtil {

    public static readonly URL_PREFIX = '/api/v1';

    public static getRequestData(req: FastifyRequest): any {
        let application = req.headers[APIHeader.KIX_APPLICATION]?.toString();
        application ??= this.getQueryValue(req, APIHeader.KIX_APPLICATION);
        const clientRequestId = APIUtil.getClientRequestId(req);
        const token = APIUtil.getToken(req, application);
        const requestId = req.headers[APIHeader.KIX_HEADER_REQUEST_ID];
        const relevantOrganisationId = req.headers[APIHeader.KIX_HEADER_RELEVANT_ORG_ID];
        const profileRequestId = `${clientRequestId}#${requestId}`;
        const baseRoute = req.headers[APIHeader.KIX_HEADER_BASE_ROUTE] || '';
        return {
            token, clientRequestId, requestId, application, profileRequestId, relevantOrganisationId,
            baseRoute
        };
    }

    public static getHeaderValue(req: FastifyRequest, header: string): string {
        return req.headers[header]?.toString();
    }

    public static getQueryValue(req: FastifyRequest, param: string): string {
        return (req as any).query ? (req as any).query[param] : undefined;
    }

    public static getToken(req: FastifyRequest, application: string): string {
        return req[`${application}-session`]?.get('session');
    }

    public static getClientRequestId(req: FastifyRequest): string {
        const application = APIUtil.getHeaderValue(req, APIHeader.KIX_APPLICATION);
        return (req as any).cookies[`${application}-clientRequestId`];
    }

    public static async getIcon(name: string): Promise<ObjectIcon> {
        const beToken = ConfigurationService.getBackendAPIToken();
        if (beToken) {
            // FIXME: do not use ObjectIconAPIService directly, there is a circular reference somewhere
            const service = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.OBJECT_ICON);
            if (service) {
                const logoLoadingOptions = new ObjectIconLoadingOptions(name, name, true);
                const objectResponse = await service.loadObjects<ObjectIcon>(
                    beToken, '', KIXObjectType.OBJECT_ICON, null, null, logoLoadingOptions
                ).catch(() => new ObjectResponse<ObjectIcon>());

                const icons = objectResponse?.objects || [];
                return icons?.length ? icons[0] : null;
            }
        }
        return null;
    }

    public static async getImprintLink(): Promise<string> {
        let imprintLink = '';
        const objectResponse = await SysConfigService.getInstance().loadObjects<SysConfigOption>(
            ConfigurationService.getBackendAPIToken(), '', KIXObjectType.SYS_CONFIG_OPTION, [SysConfigKey.IMPRINT_LINK],
            undefined, undefined
        ).catch(() => new ObjectResponse<SysConfigOption>());

        const imprintConfig = objectResponse?.objects || [];

        if (imprintConfig && imprintConfig.length) {
            const data = imprintConfig[0].Value;

            const response = await SysConfigService.getInstance().loadObjects<SysConfigOption>(
                ConfigurationService.getBackendAPIToken(), '', KIXObjectType.SYS_CONFIG_OPTION, [SysConfigKey.DEFAULT_LANGUAGE],
                undefined, undefined
            ).catch(() => new ObjectResponse<SysConfigOption>());

            const defaultLangConfig = response?.objects || [];
            if (defaultLangConfig && defaultLangConfig.length) {
                imprintLink = data[defaultLangConfig[0].Value];
            } else {
                imprintLink = data['en'];
            }
        }

        return imprintLink;
    }

    public static async getPageTitle(title: string, lang: string = 'en'): Promise<string> {
        return await TranslationAPIService.getInstance().translate(title, [], lang);
    }

    public static async getPageLanguage(req: FastifyRequest, userToken?: string): Promise<string> {
        if (userToken) {
            const userLang = await TranslationAPIService.getUserLanguage(userToken);
            if (userLang) {
                return userLang;
            }
        }

        const browserLang = await this.getBrowserLanguage(req);
        if (browserLang) {
            return browserLang;
        }

        const defaultLang = await TranslationAPIService.getSystemDefaultLanguage();
        if (defaultLang) {
            return defaultLang;
        }

        return 'en';
    }

    public static getRoutes(): any[] {
        return [
            require('./admin/Admin'),
            require('./config/Config'),
            require('./config/Form'),
            require('./context/Context'),
            require('./file/File'),
            require('./note/Note'),
            require('./notifications/Notifications'),
            require('./object/Object'),
            require('./search/Search'),
            require('./session/Session'),
            require('./session/MFA'),
            require('./session/PasswordReset'),
            require('./ticket/Ticket'),
            require('./user/User'),
            require('./webform/Webform')
        ];
    }

    public static async getBrowserLanguage(req: FastifyRequest): Promise<string> {
        const beToken = ConfigurationService.getBackendAPIToken();
        if (beToken) {

            const defaultLangs = await SysConfigService.getInstance().getSysConfigOptionValue(
                beToken, SysConfigKey.DEFAULT_USED_LANGUAGES
            );
            if (
                defaultLangs
                && req?.headers['accept-language']
            ) {
                const langs = req.headers['accept-language'].split(',');
                for (const lang of langs) {
                    const l = lang.split(';');
                    for (const dlang in defaultLangs) {
                        if (l[0].match(dlang)) {
                            return dlang;
                        }
                    }
                }
            }
        }
        return null;
    }

}