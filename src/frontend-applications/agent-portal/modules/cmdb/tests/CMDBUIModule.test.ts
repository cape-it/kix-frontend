/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

// tslint:disable
import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { ServiceRegistry } from '../../base-components/webapp/core/ServiceRegistry';
import { KIXObjectType } from '../../../model/kix/KIXObjectType';
import { LabelService } from '../../base-components/webapp/core/LabelService';
import { PostproductivCSSHandler } from '../webapp/core/table/PostproductivCSSHandler';
import { TableFactoryService } from '../../table/webapp/core/factory/TableFactoryService';
import { TableCSSHandlerRegistry } from '../../table/webapp/core/css-handler/TableCSSHandlerRegistry';
import { SearchService } from '../../search/webapp/core/SearchService';
import { CMDBService, CMDBUIModule, CompareConfigItemVersionTableFactory, ConfigItemClassDefinitionLabelProvider, ConfigItemClassLabelProvider, ConfigItemHistoryLabelProvider, ConfigItemHistoryTableFactory, ConfigItemLabelProvider, ConfigItemSearchDefinition, ConfigItemTableFactory, ConfigItemVersionCompareLabelProvider, ConfigItemVersionLabelProvider, ConfigItemVersionTableFactory } from '../webapp/core';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('CMDBReadUIModule', () => {

    let cmdbUIModule: CMDBUIModule;

    before(() => {
        cmdbUIModule = new CMDBUIModule();
    });

    describe('Should register the ui module for cmdb', () => {

        it('should register', async () => {
            await cmdbUIModule.register();
        });

        describe('check ConfigItem', () => {
            it('should register CMDBService', () => {
                const service = ServiceRegistry.getServiceInstance(KIXObjectType.CONFIG_ITEM);
                expect(service).exist;
                expect(service).instanceof(CMDBService);
            });

            it('should register ConfigItemTableFactory', () => {
                const factory = TableFactoryService.getInstance().getTableFactory(KIXObjectType.CONFIG_ITEM);
                expect(factory).exist;
                expect(factory).instanceof(ConfigItemTableFactory);
            });

            it('should register ConfigItemVersionTableFactory', () => {
                const factory = TableFactoryService.getInstance().getTableFactory(KIXObjectType.CONFIG_ITEM_VERSION);
                expect(factory).exist;
                expect(factory).instanceof(ConfigItemVersionTableFactory);
            });

            it('should register CompareConfigItemVersionTableFactory', () => {
                const factory = TableFactoryService.getInstance().getTableFactory(KIXObjectType.CONFIG_ITEM_VERSION_COMPARE);
                expect(factory).exist;
                expect(factory).instanceof(CompareConfigItemVersionTableFactory);
            });

            it('should register ConfigItemHistoryTableFactory', () => {
                const factory = TableFactoryService.getInstance().getTableFactory(KIXObjectType.CONFIG_ITEM_HISTORY);
                expect(factory).exist;
                expect(factory).instanceof(ConfigItemHistoryTableFactory);
            });

            it('should register ConfigItemLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemLabelProvider);
            });

            it('should register ConfigItemClassLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM_CLASS);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemClassLabelProvider);
            });

            it('should register ConfigItemClassDefinitionLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM_CLASS_DEFINITION);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemClassDefinitionLabelProvider);
            });

            it('should register ConfigItemHistoryLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM_HISTORY);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemHistoryLabelProvider);
            });

            it('should register ConfigItemVersionLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM_VERSION);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemVersionLabelProvider);
            });

            it('should register ConfigItemVersionCompareLabelProvider', () => {
                const labelProvider = LabelService.getInstance().getLabelProviderForType(KIXObjectType.CONFIG_ITEM_VERSION_COMPARE);
                expect(labelProvider).exist;
                expect(labelProvider).instanceof(ConfigItemVersionCompareLabelProvider);
            });

            it('should register the search definition for config item', () => {
                const definition = SearchService.getInstance().getSearchDefinition(KIXObjectType.CONFIG_ITEM);
                expect(definition).exist;
                expect(definition).instanceof(ConfigItemSearchDefinition);
            });

            it('should register the css handler for postproductive config items', () => {
                const handler = TableCSSHandlerRegistry.getObjectCSSHandler(KIXObjectType.CONFIG_ITEM);
                expect(handler).exist;
                expect(handler).an('array');
                expect(handler.length).equals(1);
                expect(handler[0]).instanceof(PostproductivCSSHandler);
            });

        });

    });

});
