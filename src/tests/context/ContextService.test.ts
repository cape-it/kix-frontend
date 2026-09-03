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

import { ConfigurationType } from '../../frontend-applications/agent-portal/model/configuration/ConfigurationType';
import { ContextConfiguration } from '../../frontend-applications/agent-portal/model/configuration/ContextConfiguration';
import { Context } from '../../frontend-applications/agent-portal/model/Context';
import { ContextDescriptor } from '../../frontend-applications/agent-portal/model/ContextDescriptor';
import { ContextFormManager } from '../../frontend-applications/agent-portal/model/ContextFormManager';
import { ContextMode } from '../../frontend-applications/agent-portal/model/ContextMode';
import { ContextPreference } from '../../frontend-applications/agent-portal/model/ContextPreference';
import { ContextStorageManager } from '../../frontend-applications/agent-portal/model/ContextStorageManager';
import { ContextType } from '../../frontend-applications/agent-portal/model/ContextType';
import { ContextExtension } from '../../frontend-applications/agent-portal/model/ContextExtension';
import { KIXObjectType } from '../../frontend-applications/agent-portal/model/kix/KIXObjectType';

import { ContextService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/ContextService';
import { FormInstance } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/FormInstance';
import { ContextAPIClient } from '../../frontend-applications/agent-portal/api-client/context/Context';
import { SessionAPIClient } from '../../frontend-applications/agent-portal/api-client/session/Session';
import { EventService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/EventService';
import { ContextEvents } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/ContextEvents';
import { AgentService } from '../../frontend-applications/agent-portal/modules/user/webapp/core/AgentService';
import { IContextServiceListener } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/IContextServiceListener';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('ContextService', () => {

    before(async () => {
        require('../TestSetup');
        cleanupContextService();
    });

    describe('Register a single ContextDescriptor', () => {

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
        });

        after(() => {
            cleanupContextService();
        });

        it('Should provide the descriptor by id', () => {
            const descriptor = ContextService.getInstance().getContextDescriptor(TestContext1.CONTEXT_ID);
            expect(descriptor).exist;
            expect(descriptor.contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('Should provide a descriptor list by context mode.', () => {
            const descriptors = ContextService.getInstance().getContextDescriptors(ContextMode.DASHBOARD);
            expect(descriptors).exist;
            expect(descriptors).an('array');
            expect(descriptors.length).greaterThan(0);
            expect(descriptors[0].contextId).equals(TestContext1.CONTEXT_ID);

            expect(ContextService.getInstance().hasContextDescriptor(TestContext1.CONTEXT_ID));
        });

    });

    describe('Register multiple ContextDescriptor', () => {

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, null, TestContext2
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.CONFIG_ITEM], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, null, TestContext4
                )
            );
        });

        after(() => {
            cleanupContextService();
        });

        it('Should provide the descriptor by id for TestContext1', () => {
            const descriptor1 = ContextService.getInstance().getContextDescriptor(TestContext1.CONTEXT_ID);
            expect(descriptor1).exist;
            expect(descriptor1.contextId).equals(TestContext1.CONTEXT_ID);
            expect(ContextService.getInstance().hasContextDescriptor(TestContext1.CONTEXT_ID));
        });

        it('Should provide the descriptor by id for TestContext2', () => {
            const descriptor2 = ContextService.getInstance().getContextDescriptor(TestContext2.CONTEXT_ID);
            expect(descriptor2).exist;
            expect(descriptor2.contextId).equals(TestContext2.CONTEXT_ID);
            expect(ContextService.getInstance().hasContextDescriptor(TestContext2.CONTEXT_ID));
        });

        it('Should provide the descriptor by id for TestContext3', () => {
            const descriptor3 = ContextService.getInstance().getContextDescriptor(TestContext3.CONTEXT_ID);
            expect(descriptor3).exist;
            expect(descriptor3.contextId).equals(TestContext3.CONTEXT_ID);
            expect(ContextService.getInstance().hasContextDescriptor(TestContext3.CONTEXT_ID));
        });

        it('Should provide the descriptor by id for TestContext4', () => {
            const descriptor4 = ContextService.getInstance().getContextDescriptor(TestContext4.CONTEXT_ID);
            expect(descriptor4).exist;
            expect(descriptor4.contextId).equals(TestContext4.CONTEXT_ID);
            expect(ContextService.getInstance().hasContextDescriptor(TestContext4.CONTEXT_ID));
        });

        it('Should provide a descriptor list by context mode DASHBOARD.', () => {
            const descriptors = ContextService.getInstance().getContextDescriptors(ContextMode.DASHBOARD);
            expect(descriptors).exist;
            expect(descriptors).an('array');
            expect(descriptors.length).equals(2);
            expect(descriptors.some((d) => d.contextId === TestContext1.CONTEXT_ID)).true;
            expect(descriptors.some((d) => d.contextId === TestContext3.CONTEXT_ID)).true;
        });

        it('Should provide a descriptor list by context mode DETAILS.', () => {
            const descriptors = ContextService.getInstance().getContextDescriptors(ContextMode.DETAILS);
            expect(descriptors).exist;
            expect(descriptors).an('array');
            expect(descriptors.length).equals(2);
            expect(descriptors.some((d) => d.contextId === TestContext2.CONTEXT_ID)).true;
            expect(descriptors.some((d) => d.contextId === TestContext4.CONTEXT_ID)).true;
        });

    });

    describe('Create Context Instance', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async () => new ContextConfiguration(TestContext1.CONTEXT_ID, 'TestConfiguration', ConfigurationType.Context, TestContext1.CONTEXT_ID);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        it('should create and provide the context instance', async () => {
            const context = await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext1.CONTEXT_ID);
            expect(context.descriptor).exist;
            expect(context.getConfiguration()).exist;

            expect(ContextService.getInstance().hasContextInstance(TestContext1.CONTEXT_ID)).true;
            expect(ContextService.getInstance().getContext(context.instanceId)).exist;
        });

    });

    describe('Create multiple Context Instance', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        it('should create and provide TestContext1', async () => {
            const context1 = await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            expect(context1).exist;
            expect(context1.contextId).equals(TestContext1.CONTEXT_ID);
            expect(context1.descriptor).exist;
            expect(context1.getConfiguration()).exist;
            expect(ContextService.getInstance().hasContextInstance(TestContext1.CONTEXT_ID)).true;
            expect(ContextService.getInstance().getContext(context1.instanceId)).exist;
        });

        it('should create and provide TestContext2', async () => {
            const context2 = await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            expect(context2).exist;
            expect(context2.contextId).equals(TestContext2.CONTEXT_ID);
            expect(context2.descriptor).exist;
            expect(context2.getConfiguration()).exist;
            expect(ContextService.getInstance().hasContextInstance(TestContext2.CONTEXT_ID)).true;
            expect(ContextService.getInstance().getContext(context2.instanceId)).exist;
        });

        it('should create and provide TestContext3', async () => {
            const context3 = await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
            expect(context3).exist;
            expect(context3.contextId).equals(TestContext3.CONTEXT_ID);
            expect(context3.descriptor).exist;
            expect(context3.getConfiguration()).exist;
            expect(ContextService.getInstance().hasContextInstance(TestContext3.CONTEXT_ID)).true;
            expect(ContextService.getInstance().getContext(context3.instanceId)).exist;
        });

        it('should create and provide TestContext4', async () => {
            const context4 = await ContextService.getInstance().createContext(TestContext4.CONTEXT_ID, null);
            expect(context4).exist;
            expect(context4.contextId).equals(TestContext4.CONTEXT_ID);
            expect(context4.descriptor).exist;
            expect(context4.getConfiguration()).exist;
            expect(ContextService.getInstance().hasContextInstance(TestContext4.CONTEXT_ID)).true;
            expect(ContextService.getInstance().getContext(context4.instanceId)).exist;
        });

    });

    describe('Create multiple Context Instance but not redundant', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        it('should not create a new context instances for TestContext1', async () => {
            const context = await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext1.CONTEXT_ID);

            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(2);
        });

        it('should create a new context instances for TestContext3', async () => {
            const context = await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext3.CONTEXT_ID);

            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(3);
        });

        it('should not create a new context instances for TestContext2', async () => {
            const context = await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext2.CONTEXT_ID);

            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(3);
        });

        it('should create a new context instances for TestContext4', async () => {
            const context = await ContextService.getInstance().createContext(TestContext4.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext4.CONTEXT_ID);

            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(4);
        });

        it('should not create a new context instances for TestContext2', async () => {
            const context = await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            expect(context).exist;
            expect(context.contextId).equals(TestContext2.CONTEXT_ID);

            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(4);
        });

    });

    describe('Set active Context', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        describe('provide a not existing active context instance (TestContext1)', () => {
            let context: Context;

            before(async () => {
                context = await ContextService.getInstance().setActiveContext(TestContext1.CONTEXT_ID);
            });

            it('should create a new context instance', async () => {
                expect(context).exist;
                expect(context.contextId).equals(TestContext1.CONTEXT_ID);
                expect(context.descriptor).exist;
                expect(context.getConfiguration()).exist;
                expect(ContextService.getInstance().hasContextInstance(TestContext1.CONTEXT_ID)).true;
                expect(ContextService.getInstance().getContext(context.instanceId)).exist;
            });

            it('should set and provide the context as active context', () => {
                const activeContext = ContextService.getInstance().getActiveContext();
                expect(activeContext).exist;
                expect(activeContext.contextId).equals(TestContext1.CONTEXT_ID);
            });
        });

        describe('provide another not existing active context instance (TestContext2)', () => {
            it('should create a new context instance', async () => {
                const context = await ContextService.getInstance().setActiveContext(TestContext2.CONTEXT_ID);
                expect(context).exist;
                expect(context.contextId).equals(TestContext2.CONTEXT_ID);
            });

            it('should set and provide the context as active context', () => {
                const context = ContextService.getInstance().getActiveContext();
                expect(context).exist;
                expect(context.contextId).equals(TestContext2.CONTEXT_ID);
            });
        });

        describe('provide another not existing active context instance (TestContext3)', () => {
            it('should create a new context instance', async () => {
                const context = await ContextService.getInstance().setActiveContext(TestContext3.CONTEXT_ID);
                expect(context).exist;
                expect(context.contextId).equals(TestContext3.CONTEXT_ID);
            });

            it('should set and provide the context as active context', () => {
                const context = ContextService.getInstance().getActiveContext();
                expect(context).exist;
                expect(context.contextId).equals(TestContext3.CONTEXT_ID);
            });
        });

        describe('provide another not existing active context instance (TestContext4)', () => {
            it('should create a new context instance', async () => {
                const context = await ContextService.getInstance().setActiveContext(TestContext4.CONTEXT_ID);
                expect(context).exist;
                expect(context.contextId).equals(TestContext4.CONTEXT_ID);
            });

            it('should set and provide the context as active context', () => {
                const context = ContextService.getInstance().getActiveContext();
                expect(context).exist;
                expect(context.contextId).equals(TestContext4.CONTEXT_ID);
            });
        });
    });

    describe('Toggle active Context', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext4.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        it('4 instances should be existing', () => {
            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).exist;
            expect(instances).an('array');
            expect(instances.length).equals(4);
        });

        it('Should set the active context (TestContext2)', async () => {
            await ContextService.getInstance().setActiveContext(TestContext2.CONTEXT_ID);
            const context = ContextService.getInstance().getActiveContext();
            expect(context).exist;
            expect(context.contextId).equals(TestContext2.CONTEXT_ID);
        });

        it('Should set the active context (TestContext4)', async () => {
            await ContextService.getInstance().setActiveContext(TestContext4.CONTEXT_ID);
            const context = ContextService.getInstance().getActiveContext();
            expect(context).exist;
            expect(context.contextId).equals(TestContext4.CONTEXT_ID);
        });

        it('Should set the active context (TestContext1)', async () => {
            await ContextService.getInstance().setActiveContext(TestContext1.CONTEXT_ID);
            const context = ContextService.getInstance().getActiveContext();
            expect(context).exist;
            expect(context.contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('Should set the active context (TestContext3)', async () => {
            await ContextService.getInstance().setActiveContext(TestContext3.CONTEXT_ID);
            const context = ContextService.getInstance().getActiveContext();
            expect(context).exist;
            expect(context.contextId).equals(TestContext3.CONTEXT_ID);
        });
    });

    describe('New instances should be sorted directly according to the active context', () => {

        let originalPermissionCheck;
        let originalLoadCOnfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadCOnfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            await ContextService.getInstance().setActiveContext(TestContext1.CONTEXT_ID);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadCOnfiguration;
        });

        it('Should create a new instance after the active context', async () => {
            await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
            const instances = ContextService.getInstance().getContextInstances();

            const index = instances.findIndex((c) => c.contextId === TestContext3.CONTEXT_ID);
            expect(index).equals(1);
        });

        it('should switch the active instance and create a new one directly according to this order', async () => {
            await ContextService.getInstance().setActiveContext(TestContext3.CONTEXT_ID);
            await ContextService.getInstance().createContext(TestContext4.CONTEXT_ID, null);
            const instances = ContextService.getInstance().getContextInstances();

            const index = instances.findIndex((c) => c.contextId === TestContext4.CONTEXT_ID);
            expect(index).equals(2);
        });

        it('the instances should have the correct order', async () => {
            const instances = ContextService.getInstance().getContextInstances();
            expect(instances.length).equals(4);
            expect(instances[0].contextId).equals(TestContext1.CONTEXT_ID);
            expect(instances[1].contextId).equals(TestContext3.CONTEXT_ID);
            expect(instances[2].contextId).equals(TestContext4.CONTEXT_ID);
            expect(instances[3].contextId).equals(TestContext2.CONTEXT_ID);
        });

    });

    describe('Remove context', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let origianlGetStoredContextList;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext4.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext4
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;
            origianlGetStoredContextList = ContextService.getInstance().getStoredContextList;

            SessionAPIClient.checkPermissions =
                async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
            ContextService.getInstance().getStoredContextList =
                async (): Promise<ContextPreference[]> => [];

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext4.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService()
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            ContextService.getInstance().getStoredContextList = origianlGetStoredContextList;
        });

        it('Should remove the context TestContext3', async () => {
            let instances = ContextService.getInstance().getContextInstances();
            const context = instances.find((c) => c.contextId === TestContext3.CONTEXT_ID);
            const success = await ContextService.getInstance().removeContext(context.instanceId);

            expect(success).true;
            instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(3);
        });

        it('Should remove the context TestContext1', async () => {
            let instances = ContextService.getInstance().getContextInstances();
            const context = instances.find((c) => c.contextId === TestContext1.CONTEXT_ID);
            const success = await ContextService.getInstance().removeContext(context.instanceId);

            expect(success).true;
            instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(2);
        });

        it('Should remove the context TestContext4', async () => {
            let instances = ContextService.getInstance().getContextInstances();
            const context = instances.find((c) => c.contextId === TestContext4.CONTEXT_ID);
            const success = await ContextService.getInstance().removeContext(context.instanceId);

            expect(success).true;
            instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(1);
        });

        it('Should remove the context TestContext2', async () => {
            let instances = ContextService.getInstance().getContextInstances();
            const context = instances.find((c) => c.contextId === TestContext2.CONTEXT_ID);
            const success = await ContextService.getInstance().removeContext(context.instanceId);

            expect(success).true;
            instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(0);
        });

    });

    // ==================== Extended Tests ====================

    describe('getContextDescriptorByUrl', () => {

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, ['tickets', 'dashboard'], TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, ['ticket'], TestContext2
                )
            );
        });

        after(() => {
            cleanupContextService();
        });

        it('should return the descriptor for a matching urlPath and mode', () => {
            const descriptor = ContextService.getInstance().getContextDescriptorByUrl('tickets', ContextMode.DASHBOARD);
            expect(descriptor).exist;
            expect(descriptor.contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('should return the descriptor for DETAILS mode', () => {
            const descriptor = ContextService.getInstance().getContextDescriptorByUrl('ticket', ContextMode.DETAILS);
            expect(descriptor).exist;
            expect(descriptor.contextId).equals(TestContext2.CONTEXT_ID);
        });

        it('should return undefined for a non-matching urlPath', () => {
            const descriptor = ContextService.getInstance().getContextDescriptorByUrl('nonexistent', ContextMode.DASHBOARD);
            expect(descriptor).undefined;
        });

        it('should return undefined for a wrong mode', () => {
            const descriptor = ContextService.getInstance().getContextDescriptorByUrl('tickets', ContextMode.DETAILS);
            expect(descriptor).undefined;
        });

    });

    describe('setContextByUrl', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, ['tickets'], TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, ['ticket'], TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should set the context by URL for DASHBOARD mode', async () => {
            const context = await ContextService.getInstance().setContextByUrl('tickets');
            expect(context).exist;
            expect(context.contextId).equals(TestContext1.CONTEXT_ID);
            expect(ContextService.getInstance().getActiveContext().contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('should set the context by URL for DETAILS mode with objectId', async () => {
            const context = await ContextService.getInstance().setContextByUrl('ticket', 123);
            expect(context).exist;
            expect(context.contextId).equals(TestContext2.CONTEXT_ID);
            expect(Number(context.getObjectId())).equals(123);
        });

        it('should return undefined for an unknown URL', async () => {
            const context = await ContextService.getInstance().setContextByUrl('unknown-url');
            expect(context).undefined;
        });

    });

    describe('allowedContextIds', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should return empty array by default', () => {
            expect(ContextService.getInstance().allowedContextIds).an('array');
            expect(ContextService.getInstance().allowedContextIds.length).equals(0);
        });

        it('should set and return allowed context ids', () => {
            ContextService.getInstance().allowedContextIds = [TestContext1.CONTEXT_ID];
            expect(ContextService.getInstance().allowedContextIds).deep.equals([TestContext1.CONTEXT_ID]);
        });

        it('should block setContextByInstanceId for a disallowed context', async () => {
            ContextService.getInstance().allowedContextIds = [TestContext1.CONTEXT_ID];
            const context2 = ContextService.getInstance().getContextInstances().find(
                (c) => c.contextId === TestContext2.CONTEXT_ID
            );
            const result = await ContextService.getInstance().setContextByInstanceId(context2.instanceId);
            expect(result).null;
        });

        it('should allow setContextByInstanceId for an allowed context', async () => {
            ContextService.getInstance().allowedContextIds = [TestContext1.CONTEXT_ID];
            const context1 = ContextService.getInstance().getContextInstances().find(
                (c) => c.contextId === TestContext1.CONTEXT_ID
            );
            const result = await ContextService.getInstance().setContextByInstanceId(context1.instanceId);
            expect(result).exist;
            expect(result.contextId).equals(TestContext1.CONTEXT_ID);
        });

    });

    describe('hasContextInstance with objectId', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, 42);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should return true for matching contextId and objectId', () => {
            expect(ContextService.getInstance().hasContextInstance(TestContext2.CONTEXT_ID, 42)).true;
        });

        it('should return false for non-matching objectId', () => {
            expect(ContextService.getInstance().hasContextInstance(TestContext2.CONTEXT_ID, 99)).false;
        });

        it('should return false for non-matching contextId', () => {
            expect(ContextService.getInstance().hasContextInstance('UnknownContext', 42)).false;
        });

    });

    describe('findContextInstance', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, 42);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should find the context instance by contextId and objectId', () => {
            const context = ContextService.getInstance().findContextInstance(TestContext2.CONTEXT_ID, 42);
            expect(context).exist;
            expect(context.contextId).equals(TestContext2.CONTEXT_ID);
            expect(Number(context.getObjectId())).equals(42);
        });

        it('should return undefined for non-matching objectId', () => {
            const context = ContextService.getInstance().findContextInstance(TestContext2.CONTEXT_ID, 99);
            expect(context).undefined;
        });

    });

    describe('getContextInstances with type and mode filter', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.DIALOG,
                    ContextMode.DETAILS, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should filter by ContextType.MAIN', () => {
            const instances = ContextService.getInstance().getContextInstances(ContextType.MAIN);
            expect(instances).an('array');
            expect(instances.length).equals(1);
            expect(instances[0].contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('should filter by ContextType.DIALOG', () => {
            const instances = ContextService.getInstance().getContextInstances(ContextType.DIALOG);
            expect(instances).an('array');
            expect(instances.length).equals(1);
            expect(instances[0].contextId).equals(TestContext2.CONTEXT_ID);
        });

        it('should filter by ContextMode.DASHBOARD', () => {
            const instances = ContextService.getInstance().getContextInstances(null, ContextMode.DASHBOARD);
            expect(instances).an('array');
            expect(instances.length).equals(1);
            expect(instances[0].contextId).equals(TestContext1.CONTEXT_ID);
        });

        it('should filter by ContextMode.DETAILS', () => {
            const instances = ContextService.getInstance().getContextInstances(null, ContextMode.DETAILS);
            expect(instances).an('array');
            expect(instances.length).equals(1);
            expect(instances[0].contextId).equals(TestContext2.CONTEXT_ID);
        });

        it('should return all instances without filter', () => {
            const instances = ContextService.getInstance().getContextInstances();
            expect(instances).an('array');
            expect(instances.length).equals(2);
        });

    });

    describe('addExtendedContext / getContextExtensions', () => {

        after(() => {
            cleanupContextService();
        });

        it('should return empty array for unknown contextId', () => {
            const extensions = ContextService.getInstance().getContextExtensions('UnknownContext');
            expect(extensions).an('array');
            expect(extensions.length).equals(0);
        });

        it('should register and return extensions', () => {
            class TestExtension extends ContextExtension { }
            ContextService.getInstance().addExtendedContext(TestContext1.CONTEXT_ID, TestExtension);
            const extensions = ContextService.getInstance().getContextExtensions(TestContext1.CONTEXT_ID);
            expect(extensions).an('array');
            expect(extensions.length).equals(1);
            expect(extensions[0]).equals(TestExtension);
        });

        it('should accumulate multiple extensions', () => {
            class TestExtension2 extends ContextExtension { }
            ContextService.getInstance().addExtendedContext(TestContext1.CONTEXT_ID, TestExtension2);
            const extensions = ContextService.getInstance().getContextExtensions(TestContext1.CONTEXT_ID);
            expect(extensions.length).equals(2);
        });

    });

    describe('getURI', () => {

        before(() => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, ['tickets'], TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, ['ticket'], TestContext2
                )
            );
        });

        after(() => {
            cleanupContextService();
        });

        it('should return the base URL for a DASHBOARD context without objectId', async () => {
            const url = await ContextService.getInstance().getURI(TestContext1.CONTEXT_ID, null, []);
            expect(url).equals('tickets');
        });

        it('should append objectId for a DETAILS context', async () => {
            const url = await ContextService.getInstance().getURI(TestContext2.CONTEXT_ID, 42, []);
            expect(url).equals('ticket/42');
        });

        it('should return empty string for unknown contextId', async () => {
            const url = await ContextService.getInstance().getURI('UnknownContext', null, []);
            expect(url).equals('');
        });

    });

    describe('notifyUpdates', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let publishedEvents: Array<{ event: string; data: any }> = [];
        let originalPublish;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DETAILS, null, null, null, TestContext2
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.DIALOG,
                    ContextMode.DETAILS, null, null, null, TestContext3
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, 42);
            await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, 42);

            originalPublish = EventService.getInstance().publish;
            EventService.getInstance().publish = (event: string, data: any) => {
                publishedEvents.push({ event, data });
            };
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            EventService.getInstance().publish = originalPublish;
        });

        it('should publish CONTEXT_UPDATE_REQUIRED for DASHBOARD context on matching objectType', () => {
            publishedEvents = [];
            ContextService.getInstance().notifyUpdates([[KIXObjectType.TICKET, 99]]);
            const dashboardEvents = publishedEvents.filter(
                (e) => e.event === ContextEvents.CONTEXT_UPDATE_REQUIRED && e.data.contextId === TestContext1.CONTEXT_ID
            );
            expect(dashboardEvents.length).greaterThan(0);
        });

        it('should publish CONTEXT_UPDATE_REQUIRED for DETAILS context on matching objectType and objectId', () => {
            publishedEvents = [];
            ContextService.getInstance().notifyUpdates([[KIXObjectType.TICKET, 42]]);
            const detailsEvents = publishedEvents.filter(
                (e) => e.event === ContextEvents.CONTEXT_UPDATE_REQUIRED && e.data.contextId === TestContext2.CONTEXT_ID
            );
            expect(detailsEvents.length).greaterThan(0);
        });

        it('should NOT publish for DIALOG context', () => {
            publishedEvents = [];
            ContextService.getInstance().notifyUpdates([[KIXObjectType.TICKET, 42]]);
            const dialogEvents = publishedEvents.filter(
                (e) => e.event === ContextEvents.CONTEXT_UPDATE_REQUIRED && e.data.contextId === TestContext3.CONTEXT_ID
            );
            expect(dialogEvents.length).equals(0);
        });

        it('should NOT publish for DETAILS context on non-matching objectId', () => {
            publishedEvents = [];
            ContextService.getInstance().notifyUpdates([[KIXObjectType.TICKET, 99]]);
            const detailsEvents = publishedEvents.filter(
                (e) => e.event === ContextEvents.CONTEXT_UPDATE_REQUIRED && e.data.contextId === TestContext2.CONTEXT_ID
            );
            expect(detailsEvents.length).equals(0);
        });

    });

    describe('isContextStored / getStoredContextList', () => {

        let originalLoadStoredContexts;
        let originalGetStoredContextList;

        before(() => {
            originalLoadStoredContexts = ContextAPIClient.loadStoredContexts;
            originalGetStoredContextList = ContextService.getInstance().getStoredContextList;

            ContextAPIClient.loadStoredContexts = async (): Promise<ContextPreference[]> => [
                new ContextPreference('instance-1', null, TestContext1.CONTEXT_ID),
                new ContextPreference('instance-2', null, TestContext2.CONTEXT_ID)
            ];
        });

        after(() => {
            cleanupContextService();
            ContextAPIClient.loadStoredContexts = originalLoadStoredContexts;
            ContextService.getInstance().getStoredContextList = originalGetStoredContextList;
        });

        it('should return the stored context list', async () => {
            const list = await ContextService.getInstance().getStoredContextList();
            expect(list).an('array');
            expect(list.length).equals(2);
        });

        it('should return true for a stored instanceId', async () => {
            const isStored = await ContextService.getInstance().isContextStored('instance-1');
            expect(isStored).true;
        });

        it('should return false for a non-stored instanceId', async () => {
            const isStored = await ContextService.getInstance().isContextStored('instance-unknown');
            expect(isStored).false;
        });

    });

    describe('updateStorage', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let originalStoreContext;
        let originalRemoveStoredContext;
        let originalLoadStoredContexts;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;
            originalStoreContext = ContextAPIClient.storeContext;
            originalRemoveStoredContext = ContextAPIClient.removeStoredContext;
            originalLoadStoredContexts = ContextAPIClient.loadStoredContexts;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
            ContextAPIClient.storeContext = async () => { };
            ContextAPIClient.removeStoredContext = async () => { };
            ContextAPIClient.loadStoredContexts = async (): Promise<ContextPreference[]> => [];

            (ContextService.getInstance() as any).storedContexts = [];

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            ContextAPIClient.storeContext = originalStoreContext;
            ContextAPIClient.removeStoredContext = originalRemoveStoredContext;
            ContextAPIClient.loadStoredContexts = originalLoadStoredContexts;
        });

        it('should call storeContext for a MAIN context', async () => {
            let storeCalled = false;
            ContextAPIClient.storeContext = async () => { storeCalled = true; };

            const context = ContextService.getInstance().getContextInstances()[0];
            await ContextService.getInstance().updateStorage(context.instanceId);

            expect(storeCalled).true;
        });

        it('should call removeStoredContext when remove=true', async () => {
            let removeCalled = false;
            ContextAPIClient.removeStoredContext = async () => { removeCalled = true; };

            const context = ContextService.getInstance().getContextInstances()[0];
            await ContextService.getInstance().updateStorage(context.instanceId, true);

            expect(removeCalled).true;
        });

    });

    describe('reorderContext', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let originalLoadStoredContexts;
        let originalSetPreferences;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext3.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext3
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;
            originalLoadStoredContexts = ContextAPIClient.loadStoredContexts;
            originalSetPreferences = AgentService.getInstance().setPreferences;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
            ContextAPIClient.loadStoredContexts = async (): Promise<ContextPreference[]> => [];
            AgentService.getInstance().setPreferences = async () => { };

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext3.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            ContextAPIClient.loadStoredContexts = originalLoadStoredContexts;
            AgentService.getInstance().setPreferences = originalSetPreferences;
        });

        it('should reorder contexts and publish CONTEXT_REORDERED', async () => {
            let reorderPublished = false;
            const originalPublish = EventService.getInstance().publish;
            EventService.getInstance().publish = (event: string, data: any) => {
                if (event === ContextEvents.CONTEXT_REORDERED) {
                    reorderPublished = true;
                }
            };

            const instances = ContextService.getInstance().getContextInstances();
            const context1 = instances.find((c) => c.contextId === TestContext1.CONTEXT_ID);
            const context3 = instances.find((c) => c.contextId === TestContext3.CONTEXT_ID);

            await ContextService.getInstance().reorderContext(context1.instanceId, context3.instanceId);

            EventService.getInstance().publish = originalPublish;

            expect(reorderPublished).true;

            const reordered = ContextService.getInstance().getContextInstances();
            expect(reordered[0].contextId).equals(TestContext2.CONTEXT_ID);
            expect(reordered[1].contextId).equals(TestContext3.CONTEXT_ID);
            expect(reordered[2].contextId).equals(TestContext1.CONTEXT_ID);
        });

    });

    describe('checkDialogConfirmation', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should resolve true for a MAIN context', async () => {
            const context = ContextService.getInstance().getContextInstances()[0];
            const confirmed = await ContextService.getInstance().checkDialogConfirmation(context.instanceId);
            expect(confirmed).true;
        });

        it('should resolve true for silent mode', async () => {
            const context = ContextService.getInstance().getContextInstances()[0];
            const confirmed = await ContextService.getInstance().checkDialogConfirmation(context.instanceId, true);
            expect(confirmed).true;
        });

    });

    describe('canRemoveContext', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should return true when context.canRemove() is true', async () => {
            const context = ContextService.getInstance().getContextInstances()[0];
            const canRemove = await ContextService.getInstance().canRemoveContext(context.instanceId);
            expect(canRemove).true;
        });

        it('should return true for unknown instanceId', async () => {
            const canRemove = await ContextService.getInstance().canRemoveContext('unknown-instance');
            expect(canRemove).true;
        });

    });

    describe('registerListener / unregisterListener', () => {

        after(() => {
            cleanupContextService();
        });

        it('should notify listener on contextRegistered', () => {
            let registeredContextId: string = null;
            const listener: IContextServiceListener = {
                contextServiceListenerId: 'test-listener-1',
                contextChanged: () => { },
                contextRegistered: (descriptor: ContextDescriptor) => {
                    registeredContextId = descriptor.contextId;
                },
                beforeDestroy: async () => { }
            };

            ContextService.getInstance().registerListener(listener);
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            expect(registeredContextId).equals(TestContext1.CONTEXT_ID);
        });

        it('should stop notifying after unregisterListener', () => {
            let registeredContextId: string = null;
            const listener: IContextServiceListener = {
                contextServiceListenerId: 'test-listener-2',
                contextChanged: () => { },
                contextRegistered: (descriptor: ContextDescriptor) => {
                    registeredContextId = descriptor.contextId;
                },
                beforeDestroy: async () => { }
            };

            ContextService.getInstance().registerListener(listener);
            ContextService.getInstance().unregisterListener('test-listener-2');

            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            expect(registeredContextId).null;
        });

    });

    describe('registerToolbarActions / getToolbarAction', () => {

        after(() => {
            cleanupContextService();
        });

        it('should register and retrieve toolbar actions', () => {
            const action1 = { title: 'action-1', run: () => { } } as any;
            const action2 = { title: 'action-2', run: () => { } } as any;

            ContextService.getInstance().registerToolbarActions([action1, action2]);

            expect(ContextService.getInstance().getToolbarAction('action-1')).equals(action1);
            expect(ContextService.getInstance().getToolbarAction('action-2')).equals(action2);
        });

        it('should return undefined for unknown action', () => {
            expect(ContextService.getInstance().getToolbarAction('unknown-action')).undefined;
        });

    });

    describe('removeAllContexts', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let originalGetStoredContextList;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;
            originalGetStoredContextList = ContextService.getInstance().getStoredContextList;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
            ContextService.getInstance().getStoredContextList = async (): Promise<ContextPreference[]> => [];

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            ContextService.getInstance().getStoredContextList = originalGetStoredContextList;
        });

        it('should remove all context instances', async () => {
            expect(ContextService.getInstance().getContextInstances().length).equals(2);

            await ContextService.getInstance().removeAllContexts(true);

            expect(ContextService.getInstance().getContextInstances().length).equals(0);
        });

    });

    describe('toggleActiveContext', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;
        let originalGetStoredContextList;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext2.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext2
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;
            originalGetStoredContextList = ContextService.getInstance().getStoredContextList;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, contextId, ConfigurationType.Context, contextId);
            ContextService.getInstance().getStoredContextList = async (): Promise<ContextPreference[]> => [];

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
            await ContextService.getInstance().createContext(TestContext2.CONTEXT_ID, null);
            await ContextService.getInstance().setActiveContext(TestContext1.CONTEXT_ID);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
            ContextService.getInstance().getStoredContextList = originalGetStoredContextList;
        });

        it('should remove the active context and switch to the target', async () => {
            expect(ContextService.getInstance().getContextInstances().length).equals(2);

            await ContextService.getInstance().toggleActiveContext(TestContext2.CONTEXT_ID, null, true);

            const instancesAfter = ContextService.getInstance().getContextInstances();
            expect(instancesAfter.length).equals(1);
            expect(instancesAfter[0].contextId).equals(TestContext2.CONTEXT_ID);
        });

    });

    describe('reloadContextConfigurations', () => {

        let originalPermissionCheck;
        let originalLoadConfiguration;

        before(async () => {
            ContextService.getInstance().registerContext(
                new ContextDescriptor(
                    TestContext1.CONTEXT_ID, [KIXObjectType.TICKET], ContextType.MAIN,
                    ContextMode.DASHBOARD, null, null, null, TestContext1
                )
            );

            originalPermissionCheck = SessionAPIClient.checkPermissions;
            originalLoadConfiguration = ContextAPIClient.loadContextConfiguration;

            SessionAPIClient.checkPermissions = async () => true;
            ContextAPIClient.loadContextConfiguration =
                async (contextId: string) => new ContextConfiguration(contextId, 'ReloadedConfig', ConfigurationType.Context, contextId);

            await ContextService.getInstance().createContext(TestContext1.CONTEXT_ID, null);
        });

        after(() => {
            cleanupContextService();
            SessionAPIClient.checkPermissions = originalPermissionCheck;
            ContextAPIClient.loadContextConfiguration = originalLoadConfiguration;
        });

        it('should reload the configuration for all context instances', async () => {
            const context = ContextService.getInstance().getContextInstances()[0];

            await ContextService.getInstance().reloadContextConfigurations();

            expect(context.getConfiguration().name).equals('ReloadedConfig');
        });

    });

});

function cleanupContextService(): void {
    const service: any = ContextService.getInstance();
    service.contextDescriptorList = [];
    service.contextInstances = [];
    service.contextCreatePromises = new Map();
    service.serviceListener = new Map();
    service.activeContext = null;
    service.activeContextIndex = -1;
    service.contextExtensions = new Map();
    service.storedContexts = null;
    service.storageProcessQueue = [];
    service.toolbarActions = new Map();
    service._allowedContextIds = [];
}


export class TestContext1 extends Context {

    public static CONTEXT_ID = 'TestContext1'

    public constructor(
        descriptor: ContextDescriptor,
        objectId: string | number = null,
        configuration: ContextConfiguration = null,
        instanceId?: string,
        formManager?: ContextFormManager,
        storageManager?: ContextStorageManager
    ) {
        super(descriptor, objectId, configuration, instanceId, new TestFormManager(), new TestStorageManager())
    }
}

class TestContext2 extends Context {

    public static CONTEXT_ID = 'TestContext2'

    public constructor(
        descriptor: ContextDescriptor,
        objectId: string | number = null,
        configuration: ContextConfiguration = null,
        instanceId?: string,
        formManager?: ContextFormManager,
        storageManager?: ContextStorageManager
    ) {
        super(descriptor, objectId, configuration, instanceId, new TestFormManager(), new TestStorageManager())
    }

}

class TestContext3 extends Context {

    public static CONTEXT_ID = 'TestContext3'

    public constructor(
        descriptor: ContextDescriptor,
        objectId: string | number = null,
        configuration: ContextConfiguration = null,
        instanceId?: string,
        formManager?: ContextFormManager,
        storageManager?: ContextStorageManager
    ) {
        super(descriptor, objectId, configuration, instanceId, new TestFormManager(), new TestStorageManager())
    }

}

class TestContext4 extends Context {

    public static CONTEXT_ID = 'TestContext4'

    public constructor(
        descriptor: ContextDescriptor,
        objectId: string | number = null,
        configuration: ContextConfiguration = null,
        instanceId?: string,
        formManager?: ContextFormManager,
        storageManager?: ContextStorageManager
    ) {
        super(descriptor, objectId, configuration, instanceId, new TestFormManager(), new TestStorageManager())
    }

}

class TestStorageManager extends ContextStorageManager {

    public constructor(
        protected context?: Context
    ) {
        super(context)
    }

    public async getStorableContextPreference(forceRemove?: boolean): Promise<ContextPreference> {
        return null;
    }

    public async loadStoredValues(contextPreference: ContextPreference): Promise<void> {
        return;
    }
}

class TestFormManager extends ContextFormManager {

    public constructor(
        protected context?: Context
    ) {
        super(context)
    }

    public async getFormId(): Promise<string> {
        return null;
    }

    public async getFormInstance(createNewInstance?: boolean, silent?: boolean): Promise<FormInstance> {
        return null;
    }

    public async setFormId(formId: string): Promise<void> {
        return;
    }

    public async addStorableValue(contextPreference: ContextPreference): Promise<void> {
        return;
    }

    public async loadStoredValue(contextPreference: ContextPreference): Promise<void> {
        return;
    }
}