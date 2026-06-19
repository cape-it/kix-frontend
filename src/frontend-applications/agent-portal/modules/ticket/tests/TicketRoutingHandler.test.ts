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
import { TicketRoutingHandler } from '../webapp/core/context/TicketRoutingHandler';
import { KIXObjectService } from '../../base-components/webapp/core/KIXObjectService';
import { KIXObject } from '../../../model/kix/KIXObject';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('TicketRoutingHandler', () => {

    const routingHandler = new TicketRoutingHandler();

    describe('Should not deliver ticketId if no object id is given', () => {

        it('Should return undefined', async () => {
            const ticketId = await routingHandler.getObjectId(undefined, undefined);
            expect(ticketId).undefined;
        });
    });

    describe('Route to ticket with matching id (single search result)', () => {

        let originalLoadObjects;

        before(() => {
            originalLoadObjects = KIXObjectService.loadObjects;
            KIXObjectService.loadObjects = async <T extends KIXObject>(): Promise<T[]> => {
                return [{ TicketID: 5 }] as any;
            }
        });

        after(() => {
            KIXObjectService.loadObjects = originalLoadObjects;
        });

        it('Should return the ticket id for the given objectid', async () => {
            const ticketId = await routingHandler.getObjectId(5, undefined);
            expect(ticketId).equals(5);
        });

    });

    describe('Route to ticket with matching id (multiple tickets found)', () => {

        let originalLoadObjects;

        before(() => {
            originalLoadObjects = KIXObjectService.loadObjects;
            KIXObjectService.loadObjects = async <T extends KIXObject>(): Promise<T[]> => {
                return [{ TicketID: 5 }, { TicketID: 7 }, { TicketID: 9 }] as any;
            }
        });

        after(() => {
            KIXObjectService.loadObjects = originalLoadObjects;
        });

        it('Should return the ticket id for the given objectid', async () => {
            const ticketId = await routingHandler.getObjectId(7, undefined);
            expect(ticketId).equals(7);
        });

    });

    describe('Route to ticket with matching number (single search result)', () => {

        let originalLoadObjects;

        before(() => {
            originalLoadObjects = KIXObjectService.loadObjects;
            KIXObjectService.loadObjects = async <T extends KIXObject>(): Promise<T[]> => {
                return [{ TicketID: 5, TicketNumber: 456 }] as any;
            }
        });

        after(() => {
            KIXObjectService.loadObjects = originalLoadObjects;
        });

        it('Should return the ticket id for the given ticket number', async () => {
            const ticketId = await routingHandler.getObjectId(456, undefined);
            expect(ticketId).equals(5);
        });

    });

    describe('Route to ticket with matching number (multiple search result) ?asNumber=1', () => {

        let originalLoadObjects;

        before(() => {
            originalLoadObjects = KIXObjectService.loadObjects;
            KIXObjectService.loadObjects = async <T extends KIXObject>(): Promise<T[]> => {
                return [
                    { TicketID: 6, TicketNumber: 987 }
                ] as any;
            }
        });

        after(() => {
            KIXObjectService.loadObjects = originalLoadObjects;
        });

        it('Should return the ticket id for the given ticket number', async () => {
            const urlParams = new URLSearchParams([['asNumber', "1"]]);
            const ticketId = await routingHandler.getObjectId(987, urlParams);
            expect(ticketId).equals(6);
        });

    });

    describe('Should not route to ticket with wrong url parameter ?asNumber=abc', () => {

        let originalLoadObjects;

        before(() => {
            originalLoadObjects = KIXObjectService.loadObjects;
            KIXObjectService.loadObjects = async <T extends KIXObject>(): Promise<T[]> => {
                return [
                    { TicketID: 5, TicketNumber: 456 },
                    { TicketID: 6, TicketNumber: 987 },
                    { TicketID: 7, TicketNumber: 123 }
                ] as any;
            }
        });

        after(() => {
            KIXObjectService.loadObjects = originalLoadObjects;
        });

        it('Should not return the ticket id for the given ticket number', async () => {
            const urlParams = new URLSearchParams([['asNumber', "abc"]]);
            const ticketId = await routingHandler.getObjectId(987, urlParams);
            expect(ticketId).undefined;
        });

    });

});
