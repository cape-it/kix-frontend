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

import { AdminAPIClient } from '../../../frontend-applications/agent-portal/api-client/admin/Admin';
import { AdminModule } from '../../../frontend-applications/agent-portal/modules/admin/model/AdminModule';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - Admin', () => {

    describe('Cache AdminModules', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = AdminAPIClient.executeRequest;
            AdminAPIClient.executeRequest = async (): Promise<Response> => {
                expect(true).false;
                return new Response(null);
            };
            (AdminAPIClient as any).adminModules = [];
        });

        after(() => {
            (AdminAPIClient as any).adminModules = undefined;
            AdminAPIClient.executeRequest = originalExecRequest;
        });

        it('Should deliver cached admin modules', async () => {
            const modules = await AdminAPIClient.loadAdminCategories();
            expect(modules).not.undefined;
            expect(modules).empty;
        });

    });

    describe('Clear Cache AdminModules', () => {

        before(() => {
            (AdminAPIClient as any).adminModules = [];
        });

        after(() => {
            (AdminAPIClient as any).adminModules = undefined;
        });

        it('Should deliver cached admin modules', async () => {
            AdminAPIClient.clearAdminModuleCache();
            expect((AdminAPIClient as any).adminModules).null;
        });

    });

    describe('Load AdminModules (with Request)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = AdminAPIClient.executeRequest;
            AdminAPIClient.executeRequest = async (): Promise<Response> => {
                const moduleResponse = {
                    modules: [
                        new AdminModule(null, 'test-module', 'TestModule'),
                        new AdminModule(null, 'test-module1', 'TestModule1'),
                        new AdminModule(null, 'test-module2', 'TestModule2')
                    ]
                };
                return new Response(JSON.stringify(moduleResponse));
            };
        });

        after(() => {
            AdminAPIClient.executeRequest = originalExecRequest;
        });

        it('Should deliver cached admin modules', async () => {
            const modules = await AdminAPIClient.loadAdminCategories();
            expect(modules).not.undefined;
            expect(modules.length).equals(3);
            expect(modules[0].id).equals('test-module');
            expect(modules[0].name).equals('TestModule');
        });

    });

    describe('Get AdminModule (without Request - from Cache)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = AdminAPIClient.executeRequest;
            AdminAPIClient.executeRequest = async (): Promise<Response> => {
                expect(true).false;
                return new Response(null);
            };

            (AdminAPIClient as any).adminModules = [
                new AdminModule(null, 'invalidid1', 'invalid1'),
                new AdminModule(null, 'invalidid2', 'invalid2'),
                new AdminModule(null, 'invalidid3', 'invalid3'),
                new AdminModule(null, 'invalidid4', 'invalid4'),
                new AdminModule(null, 'test-module', 'TestModule'),
                new AdminModule(null, 'invalidid5', 'invalid5'),
                new AdminModule(null, 'invalidid6', 'invalid6'),
                new AdminModule(null, 'invalidid7', 'invalid7'),
            ];
        });

        after(() => {
            AdminAPIClient.executeRequest = originalExecRequest;
        });

        it('Should deliver cached admin modules', async () => {
            const module = await AdminAPIClient.getAdminModule('test-module');
            expect(module).not.undefined;
            expect(module.id).equals('test-module');
            expect(module.name).equals('TestModule');
        });

    });

    describe('Get AdminModule from substructure (without Request - from Cache)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = AdminAPIClient.executeRequest;
            AdminAPIClient.executeRequest = async (): Promise<Response> => {
                expect(true).false;
                return new Response(null);
            };

            const testModule = new AdminModule(null, 'test-module', 'TestModule');
            testModule.children.push(
                new AdminModule(null, 'invalid-submodule1', 'invalid-Submodule1'),
                new AdminModule(null, 'invalid-submodule2', 'invalid-Submodule2'),
                new AdminModule(null, 'invalid-submodule3', 'invalid-Submodule3'),
                new AdminModule(null, 'submodule', 'SubModule'),
                new AdminModule(null, 'invalid-submodule4', 'invalid-Submodule4'),
                new AdminModule(null, 'invalid-submodule5', 'invalid-Submodule5'),
                new AdminModule(null, 'invalid-submodule6', 'invalid-Submodule6'),
            );

            (AdminAPIClient as any).adminModules = [
                new AdminModule(null, 'invalidid1', 'invalid1'),
                new AdminModule(null, 'invalidid2', 'invalid2'),
                new AdminModule(null, 'invalidid3', 'invalid3'),
                new AdminModule(null, 'invalidid4', 'invalid4'),
                testModule,
                new AdminModule(null, 'invalidid5', 'invalid5'),
                new AdminModule(null, 'invalidid6', 'invalid6'),
                new AdminModule(null, 'invalidid7', 'invalid7'),
            ];
        });

        after(() => {
            AdminAPIClient.executeRequest = originalExecRequest;
            (AdminAPIClient as any).adminModules = undefined;
        });

        it('Should deliver cached admin modules', async () => {
            const module = await AdminAPIClient.getAdminModule('submodule');
            expect(module).not.undefined;
            expect(module.id).equals('submodule');
            expect(module.name).equals('SubModule');
        });

    });

    describe('Get AdminModule from substructure (with Request)', () => {

        let originalExecRequest;

        before(() => {
            originalExecRequest = AdminAPIClient.executeRequest;
            AdminAPIClient.executeRequest = async (): Promise<Response> => {
                const testModule = new AdminModule(null, 'test-module', 'TestModule');
                testModule.children.push(
                    new AdminModule(null, 'invalid-submodule1', 'invalid-Submodule1'),
                    new AdminModule(null, 'invalid-submodule2', 'invalid-Submodule2'),
                    new AdminModule(null, 'invalid-submodule3', 'invalid-Submodule3'),
                    new AdminModule(null, 'submodule', 'SubModule'),
                    new AdminModule(null, 'invalid-submodule4', 'invalid-Submodule4'),
                    new AdminModule(null, 'invalid-submodule5', 'invalid-Submodule5'),
                    new AdminModule(null, 'invalid-submodule6', 'invalid-Submodule6'),
                );
                const moduleResponse = {
                    modules: [
                        new AdminModule(null, 'invalidid1', 'invalid1'),
                        new AdminModule(null, 'invalidid2', 'invalid2'),
                        new AdminModule(null, 'invalidid3', 'invalid3'),
                        new AdminModule(null, 'invalidid4', 'invalid4'),
                        testModule,
                        new AdminModule(null, 'invalidid5', 'invalid5'),
                        new AdminModule(null, 'invalidid6', 'invalid6'),
                        new AdminModule(null, 'invalidid7', 'invalid7'),
                    ]
                };
                return new Response(JSON.stringify(moduleResponse));
            };
        });

        after(() => {
            AdminAPIClient.executeRequest = originalExecRequest;
        });

        it('Should deliver cached admin modules', async () => {
            const module = await AdminAPIClient.getAdminModule('submodule');
            expect(module).not.undefined;
            expect(module.id).equals('submodule');
            expect(module.name).equals('SubModule');
        });

    });

});