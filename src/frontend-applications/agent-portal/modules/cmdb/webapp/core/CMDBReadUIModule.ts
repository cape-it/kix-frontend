/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import {
    CMDBContext,
    CompareConfigItemVersionContext,
    ConfigItemDetailsContext,
    ConfigItemFormService,
    ConfigItemSearchContext,
    ConfigItemVersionCompareAction,
} from '.';
import { CRUD } from '../../../../../../server/model/rest/CRUD';
import { ContextDescriptor } from '../../../../model/ContextDescriptor';
import { ContextMode } from '../../../../model/ContextMode';
import { ContextType } from '../../../../model/ContextType';
import { IUIModule } from '../../../../model/IUIModule';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { UIComponentPermission } from '../../../../model/UIComponentPermission';
import { ActionFactory } from '../../../base-components/webapp/core/ActionFactory';
import { ContextService } from '../../../base-components/webapp/core/ContextService';
import { PlaceholderService } from '../../../base-components/webapp/core/PlaceholderService';
import { RoutingService } from '../../../base-components/webapp/core/RoutingService';
import { ServiceRegistry } from '../../../base-components/webapp/core/ServiceRegistry';
import { GraphService } from '../../../graph/webapp/core/GraphService';
import { PersonalSettingsService } from '../../../user/model/PersonalSettingsService';
import { ConfigItemPrintAction } from './actions/ConfigItemPrintAction';
import { CMDBGraphInstance } from './CMDBGraphInstance';
import { CMDBInitialSiteURLNodesService } from './CMDBInitialSiteURLNodesService';
import { ConfigItemPlaceholderHandler } from './ConfigItemPlaceholderHandler';
import { AssetRoutingHandler } from './context/AssetRoutingHandler';

export class UIModule implements IUIModule {

    public name: string = 'CMDBReadUIModule';

    public priority: number = 200;

    public async register(): Promise<void> {
        ServiceRegistry.registerServiceInstance(ConfigItemFormService.getInstance());

        PlaceholderService.getInstance().registerPlaceholderHandler(ConfigItemPlaceholderHandler.getInstance());

        PersonalSettingsService.getInstance().registerInitialURLSiteExtendedService(
            new CMDBInitialSiteURLNodesService()
        );

        RoutingService.getInstance().registerRoutingHandler(new AssetRoutingHandler());

        await this.registerContexts();
        this.registerActions();
    }

    public async registerExtensions(): Promise<void> {
        GraphService.registerGraphInstance('ConfigItemLinkGraph', CMDBGraphInstance);
    }

    private async registerContexts(): Promise<void> {
        const cmdbContext = new ContextDescriptor(
            CMDBContext.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM], ContextType.MAIN, ContextMode.DASHBOARD,
            false, 'cmdb-module', ['configitems'], CMDBContext
        );
        ContextService.getInstance().registerContext(cmdbContext);

        const configItemDetailsContext = new ContextDescriptor(
            ConfigItemDetailsContext.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM], ContextType.MAIN, ContextMode.DETAILS,
            true, 'object-details-page', ['configitems'], ConfigItemDetailsContext,
            [
                new UIComponentPermission('cmdb/configitems', [CRUD.READ])
            ],
            'Translatable#Bulk', 'kix-icon-gear'
        );
        ContextService.getInstance().registerContext(configItemDetailsContext);

        const searchConfigItemContext = new ContextDescriptor(
            ConfigItemSearchContext.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM], ContextType.MAIN, ContextMode.SEARCH,
            false, 'search', ['configitems'], ConfigItemSearchContext,

            [
                new UIComponentPermission('cmdb/configitems', [CRUD.READ])
            ],
            'Translatable#Asset', 'kix-icon-ci', null, 200
        );
        ContextService.getInstance().registerContext(searchConfigItemContext);

        const compareConfigItemContext = new ContextDescriptor(
            CompareConfigItemVersionContext.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM_VERSION_COMPARE],
            ContextType.MAIN, ContextMode.DETAILS,
            false, 'compare-config-item-version-dialog', ['versioncompare'], CompareConfigItemVersionContext,
            [
                new UIComponentPermission('cmdb/configitems', [CRUD.READ])
            ],
            'Translatable#Compare Asset Versions', 'kix-icon-gear'
        );
        ContextService.getInstance().registerContext(compareConfigItemContext);
    }

    private registerActions(): void {
        ActionFactory.getInstance().registerAction(
            'config-item-version-compare-action', ConfigItemVersionCompareAction
        );
        ActionFactory.getInstance().registerAction('config-item-print-action', ConfigItemPrintAction);
    }

}
