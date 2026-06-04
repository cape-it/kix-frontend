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

import { RequestMethod } from '../../../server/model/rest/RequestMethod';
import { NotificationsAPIClient } from '../../../frontend-applications/agent-portal/api-client/notifications/NotificationsAPIClient';
import { UserType } from '../../../frontend-applications/agent-portal/modules/user/model/UserType';
import { CollectionManager } from '../../../frontend-applications/agent-portal/api-client/object/CollectionManager';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('API Client Tests - CollectionManager', () => {

    it('Should deliver the singleton instance', () => {
        const manager = CollectionManager.getInstance();
        expect(manager).not.undefined;
    });

    describe('handle result (without limit)', () => {

        after(() => {
            (CollectionManager.getInstance() as any).collectionsCounts.clear();
        });

        it('Should add a new count for a collection', () => {
            CollectionManager.getInstance().handleResult('test-collection', undefined, undefined, 9);
            const totalCount = CollectionManager.getInstance().getCollectionsCount('test-collection');
            expect(totalCount).equals(9);
        });

        it('Should not have a limit for collection', () => {
            const limit = CollectionManager.getInstance().getCollectionsLimit('test-collection');
            expect(limit).undefined;
        });

        it('Should not add a collection without an id', () => {
            CollectionManager.getInstance().handleResult(undefined, undefined, undefined, undefined);
            const count = CollectionManager.getInstance().getCollectionsCount(undefined);
            expect(count).undefined;
        });

    });

    describe('handle result (with limit)', () => {

        after(() => {
            (CollectionManager.getInstance() as any).collectionsCounts.clear();
            (CollectionManager.getInstance() as any).collectionsLimits.clear();
        });

        it('Should add a new count for a collection with limit and wihtout objectsLength', () => {
            CollectionManager.getInstance().handleResult('test-collection', undefined, 5, 9);
            const totalCount = CollectionManager.getInstance().getCollectionsCount('test-collection');
            expect(totalCount).equals(9);

            const limit = CollectionManager.getInstance().getCollectionsLimit('test-collection');
            expect(limit).equals(0);
        });

        it('Should add a new count for a collection with limit and with objectsLength > limit', () => {
            CollectionManager.getInstance().handleResult('test-collection', 10, 5, 9);
            const totalCount = CollectionManager.getInstance().getCollectionsCount('test-collection');
            expect(totalCount).equals(9);

            const limit = CollectionManager.getInstance().getCollectionsLimit('test-collection');
            expect(limit).equals(5);
        });

        it('Should add a new count for a collection with limit and with objectsLength < limit', () => {
            CollectionManager.getInstance().handleResult('test-collection', 3, 5, 9);
            const totalCount = CollectionManager.getInstance().getCollectionsCount('test-collection');
            expect(totalCount).equals(9);

            const limit = CollectionManager.getInstance().getCollectionsLimit('test-collection');
            expect(limit).equals(3);
        });

    });

    describe('AbortConrtoller', () => {

        after(() => {
            (CollectionManager.getInstance() as any).collectionsController.clear();
        });

        it('should set and get the AbortController', () => {
            CollectionManager.getInstance().set('test-controller', new AbortController());
            const controller = CollectionManager.getInstance().get('test-controller');
            expect(controller).not.undefined;
        });

        it('Should delete the controller', () => {
            CollectionManager.getInstance().delete('test-controller');
            const controller = CollectionManager.getInstance().get('test-controller');
            expect(controller).undefined;
        });

    });

});