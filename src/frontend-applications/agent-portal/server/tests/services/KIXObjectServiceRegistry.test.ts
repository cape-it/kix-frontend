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
import { KIXObjectType } from '../../../model/kix/KIXObjectType';
import { IKIXObjectService } from '../../services/IKIXObjectService';
import { KIXObjectServiceRegistry } from '../../services/KIXObjectServiceRegistry';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('KIXObjectServiceRegistry', () => {

    beforeEach(() => {
        resetRegistry();
    });

    afterEach(() => {
        resetRegistry();
    });

    describe('getServiceInstance without registered services', () => {

        it('should return undefined for any object type', () => {
            const service = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.TICKET);
            expect(service).undefined;
        });

        it('should return undefined for an unknown string object type', () => {
            const service = KIXObjectServiceRegistry.getServiceInstance('UnknownType');
            expect(service).undefined;
        });

    });

    describe('registerServiceInstance / getServiceInstance', () => {

        it('should provide the registered service for a supported object type', () => {
            const service = createTestService([KIXObjectType.TICKET]);
            KIXObjectServiceRegistry.registerServiceInstance(service);

            const found = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.TICKET);
            expect(found).exist;
            expect(found).equals(service);
        });

        it('should return undefined for an unsupported object type', () => {
            const service = createTestService([KIXObjectType.TICKET]);
            KIXObjectServiceRegistry.registerServiceInstance(service);

            const found = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.CONTACT);
            expect(found).undefined;
        });

        it('should support plain string object types', () => {
            const service = createTestService(['MyPluginObject']);
            KIXObjectServiceRegistry.registerServiceInstance(service);

            const found = KIXObjectServiceRegistry.getServiceInstance('MyPluginObject');
            expect(found).exist;
            expect(found).equals(service);
        });

        it('should keep registrations across calls (singleton)', () => {
            const service = createTestService([KIXObjectType.ORGANISATION]);
            KIXObjectServiceRegistry.registerServiceInstance(service);

            const found = KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.ORGANISATION);
            expect(found).equals(service);
        });

    });

    describe('Multiple registered services', () => {

        it('should return the first service matching the object type', () => {
            const ticketService = createTestService([KIXObjectType.TICKET]);
            const contactService = createTestService([KIXObjectType.CONTACT]);
            const secondTicketService = createTestService([KIXObjectType.TICKET]);

            KIXObjectServiceRegistry.registerServiceInstance(ticketService);
            KIXObjectServiceRegistry.registerServiceInstance(contactService);
            KIXObjectServiceRegistry.registerServiceInstance(secondTicketService);

            expect(KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.TICKET)).equals(ticketService);
            expect(KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.CONTACT)).equals(contactService);
        });

        it('should return the service with multiple supported types for each of them', () => {
            const multiService = createTestService([KIXObjectType.CONFIG_ITEM, KIXObjectType.CONFIG_ITEM_CLASS]);
            KIXObjectServiceRegistry.registerServiceInstance(multiService);

            expect(KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.CONFIG_ITEM)).equals(multiService);
            expect(KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.CONFIG_ITEM_CLASS)).equals(multiService);
        });

        it('should keep duplicate registrations without deduplication', () => {
            const service = createTestService([KIXObjectType.TICKET]);
            KIXObjectServiceRegistry.registerServiceInstance(service);
            KIXObjectServiceRegistry.registerServiceInstance(service);

            const registry: any = (KIXObjectServiceRegistry as any).getInstance();
            expect(registry.services.length).equals(2);
            expect(KIXObjectServiceRegistry.getServiceInstance(KIXObjectType.TICKET)).equals(service);
        });

    });

});

function resetRegistry(): void {
    (KIXObjectServiceRegistry as any).INSTANCE = undefined;
}

function createTestService(supportedTypes: Array<KIXObjectType | string>): IKIXObjectService {
    const service = {
        isServiceFor: (kixObjectType: KIXObjectType | string): boolean => supportedTypes.includes(kixObjectType),
        loadObjects: async (): Promise<any> => null,
        createObject: async (): Promise<string | number> => null,
        updateObject: async (): Promise<string | number> => null,
        deleteObject: async (): Promise<any[]> => [],
        commitObject: async (): Promise<string | number> => null,
        loadDisplayValue: async (): Promise<string> => '',
        getObjectClass: (): any => null
    };
    return service as IKIXObjectService;
}