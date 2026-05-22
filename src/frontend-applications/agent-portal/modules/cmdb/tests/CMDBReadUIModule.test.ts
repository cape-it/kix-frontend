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
import { ServiceType } from '../../base-components/webapp/core/ServiceType';
import { ActionFactory } from '../../base-components/webapp/core/ActionFactory';
import { CMDBReadUIModule, ConfigItemFormService } from '../webapp/core';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('CMDBReadUIModule', () => {

    let cmdbReadUIModule: CMDBReadUIModule;

    before(() => {
        cmdbReadUIModule = new CMDBReadUIModule();
    });

    describe('Should register the ui read module for cmdb', () => {

        it('should register', async () => {
            await cmdbReadUIModule.register();
        });

        describe('check ConfigItem', () => {

            it('should register ConfigItemFormService', () => {
                const service = ServiceRegistry.getServiceInstance(KIXObjectType.CONFIG_ITEM, ServiceType.FORM);
                expect(service).exist;
                expect(service).instanceof(ConfigItemFormService);
            });

            it('should register the ConfigItemVersionCompareAction', () => {
                expect(ActionFactory.getInstance().hasAction('config-item-version-compare-action')).true;
            });

        });

    });

});
