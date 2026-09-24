/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { appendFileSync } from 'fs';
import { SessionAPIClient } from '../../../../api-client/session/Session';
import { AgentPortalConfiguration } from '../../../../model/configuration/AgentPortalConfiguration';
import { IKIXModuleExtension } from '../../../../model/IKIXModuleExtension';
import { BrowserUtil } from '../../../base-components/webapp/core/BrowserUtil';
import { ClientStorageService } from '../../../base-components/webapp/core/ClientStorageService';
import { ContextHistory } from '../../../base-components/webapp/core/ContextHistory';
import { ContextService } from '../../../base-components/webapp/core/ContextService';
import { KIXModulesService } from '../../../base-components/webapp/core/KIXModulesService';
import { NotificationService } from '../../../notification/webapp/core';
import { PortalNotificationService } from '../../../portal-notification/webapp/core/PortalNotificationService';
import { SysConfigService } from '../../../sysconfig/webapp/core';
import { PersonalSettingsProperty } from '../../../user/model/PersonalSettingsProperty';
import { AgentService } from '../../../user/webapp/core/AgentService';
import { DefaultColorConfiguration } from '../../../../model/configuration/DefaultColorConfiguration';

export class AgentPortalService {

    private static modules: IKIXModuleExtension[];

    private static userColors: Map<number, string> = new Map();

    public static async initApplication(modules: IKIXModuleExtension[]): Promise<void> {
        this.modules = modules;
        // set base for relative links
        this.setBaseLink();

        await this.checkAuthentication();

        ClientStorageService.checkLocalStorage();

        const loginHighContrast = BrowserUtil.isBooleanTrue(ClientStorageService.getOption('login-high-contrast'));
        if (loginHighContrast || await AgentPortalService.isHighContrastEnabled()) {
            await AgentPortalService.setHighContrast(true);
        }

        await ContextService.getInstance().initialize();
        PortalNotificationService.getInstance();
        ContextHistory.getInstance();
        BrowserUtil.handleBeforeUnload();

        await KIXModulesService.getInstance().init(this.modules);

        NotificationService.getInstance().registerNotificationServiceWorker();
    }

    private static setBaseLink(): void {
        if (window?.location?.origin) {
            const head = document.getElementsByTagName('head');
            if (head && head[0]) {
                const base = document.createElement('base');
                base.href = window?.location?.origin;
                head[0].appendChild(base);
            }
        }
    }

    private static async checkAuthentication(): Promise<void> {
        if (!SessionAPIClient.validateToken()) {
            window.location.replace('/auth');
        }

        const currentUser = await SessionAPIClient.getCurrentUser();
        ClientStorageService.setOption('UserId', currentUser?.UserID?.toString());
    }

    public static async getPreferedEditorTemplate(): Promise<any> {
        const validEditors = ['tiptap', 'ckeditor5'];

        let editorType = 'ckeditor5';
        try {
            const apConfig = await SysConfigService.getInstance().getPortalConfiguration<AgentPortalConfiguration>();
            editorType = apConfig?.editorType?.toLowerCase() || editorType;

            if (!validEditors.includes(editorType)) {
                editorType = 'ckeditor5';
            }
        } catch (e) {
            editorType = 'ckeditor5';
        }

        const componentId = editorType === 'ckeditor5' ? 'editor' : `${editorType}-editor`;
        const editorTemplate = KIXModulesService.getComponentTemplate(componentId)
            || KIXModulesService.getComponentTemplate('editor');

        return editorTemplate;
    }

    public static async getUserColor(userId: number): Promise<string> {
        if (!this.userColors.has(userId)) {
            let color = '#5b5b5b';

            const isHighContrast = await AgentPortalService.isHighContrastEnabled();
            if (userId !== 1 && !isHighContrast) {
                const colorConfig = await SysConfigService.getInstance().getUIConfiguration<DefaultColorConfiguration>(
                    DefaultColorConfiguration.CONFIGURATION_ID
                );
                if (Array.isArray(colorConfig?.defaultColors) && colorConfig.defaultColors.length) {
                    const configuredColor = colorConfig.defaultColors[userId % colorConfig.defaultColors.length];
                    if (configuredColor) {
                        color = configuredColor;
                    }
                }
            }

            this.userColors.set(userId, color);
        }

        return this.userColors.get(userId);
    }

    public static async isHighContrastEnabled(): Promise<boolean> {
        const highContrastPreference = await AgentService.getInstance().getUserPreference(
            PersonalSettingsProperty.HIGH_CONTRAST
        ).catch(() => null);

        const isPreferenceSet = BrowserUtil.isBooleanTrue(highContrastPreference?.Value);

        const isPrefersContrast = window.matchMedia('(prefers-contrast: more)').matches;

        return isPreferenceSet || isPrefersContrast;
    }

    public static async setHighContrast(active: boolean, noUpdate: boolean = false): Promise<void> {
        if (!noUpdate) {
            await AgentService.getInstance().setPreferences([
                [PersonalSettingsProperty.HIGH_CONTRAST, active]
            ]).catch(() => null);
        }
        const htmlTag = document.documentElement;
        htmlTag.dataset.bsTheme = active ? 'high-contrast' : 'kix';

        if (!active) {
            ClientStorageService.deleteState('login-high-contrast');
        }
    }

}