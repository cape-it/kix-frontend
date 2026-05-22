/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import {
    CMDBService,
    CompareConfigItemVersionTableFactory,
    ConfigItemClassDefinitionLabelProvider,
    ConfigItemClassLabelProvider,
    ConfigItemHistoryLabelProvider,
    ConfigItemHistoryTableFactory,
    ConfigItemLabelProvider,
    ConfigItemSearchDefinition,
    ConfigItemTableFactory,
    ConfigItemVersionCompareLabelProvider,
    ConfigItemVersionLabelProvider,
    ConfigItemVersionTableFactory
} from '.';
import { IUIModule } from '../../../../model/IUIModule';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { LabelService } from '../../../base-components/webapp/core/LabelService';
import { ServiceRegistry } from '../../../base-components/webapp/core/ServiceRegistry';
import { GraphService } from '../../../graph/webapp/core/GraphService';
import { SearchService } from '../../../search/webapp/core/SearchService';
import { TableCSSHandlerRegistry } from '../../../table/webapp/core/css-handler/TableCSSHandlerRegistry';
import { TableFactoryService } from '../../../table/webapp/core/factory/TableFactoryService';
import { CMDBGraphInstance } from './CMDBGraphInstance';
import { PostproductivCSSHandler } from './table/PostproductivCSSHandler';

export class UIModule implements IUIModule {

    public name: string = 'CMDBUIModule';

    public priority: number = 200;

    public async register(): Promise<void> {
        ServiceRegistry.registerServiceInstance(CMDBService.getInstance());

        TableFactoryService.getInstance().registerFactory(new ConfigItemTableFactory());
        TableFactoryService.getInstance().registerFactory(new ConfigItemVersionTableFactory());
        TableFactoryService.getInstance().registerFactory(new CompareConfigItemVersionTableFactory());
        TableFactoryService.getInstance().registerFactory(new ConfigItemHistoryTableFactory());

        LabelService.getInstance().registerLabelProvider(new ConfigItemLabelProvider());
        LabelService.getInstance().registerLabelProvider(new ConfigItemClassLabelProvider());
        LabelService.getInstance().registerLabelProvider(new ConfigItemClassDefinitionLabelProvider());
        LabelService.getInstance().registerLabelProvider(new ConfigItemHistoryLabelProvider());
        LabelService.getInstance().registerLabelProvider(new ConfigItemVersionLabelProvider());
        LabelService.getInstance().registerLabelProvider(new ConfigItemVersionCompareLabelProvider());

        SearchService.getInstance().registerSearchDefinition(new ConfigItemSearchDefinition());

        TableCSSHandlerRegistry.getInstance().registerObjectCSSHandler(
            KIXObjectType.CONFIG_ITEM, new PostproductivCSSHandler()
        );
    }

    public async registerExtensions(): Promise<void> {
        GraphService.registerGraphInstance('ConfigItemLinkGraph', CMDBGraphInstance);
    }
}
