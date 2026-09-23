/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { BulkManager } from './BulkManager';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../model/kix/KIXObject';
import { LinkManager } from '../../../links/webapp/core/LinkManager';

export class BulkService {

    private static INSTANCE: BulkService;

    public static getInstance(): BulkService {
        if (!BulkService.INSTANCE) {
            BulkService.INSTANCE = new BulkService();
        }
        return BulkService.INSTANCE;
    }

    private constructor() { }

    private bulkManagerClasses: Map<KIXObjectType | string, new () => BulkManager> = new Map();
    private bulkManager: BulkManager[] = [];
    private linkManager: LinkManager[] = [];

    public registerBulkManagerClass(
        objectType: KIXObjectType | string, bulkManagerClass: new () => BulkManager
    ): void {
        this.bulkManagerClasses.set(objectType, bulkManagerClass);
    }

    public getBulkManager(objectType: KIXObjectType | string): BulkManager {
        let bulkManager = this.bulkManager.find((bm) => bm.objectType === objectType);
        if (!bulkManager && this.bulkManagerClasses.has(objectType)) {
            const managerClass = this.bulkManagerClasses.get(objectType);
            bulkManager = new managerClass();
            this.bulkManager.push(bulkManager);
        }
        return bulkManager;
    }

    public destroyBulkManager(bulkManager: BulkManager): void {
        const index = this.bulkManager.findIndex((bm) => bm.objectType === bulkManager.objectType);
        if (index !== -1) {
            this.bulkManager.splice(index, 1);
        }
    }

    public hasBulkManager(objectType: KIXObjectType | string): boolean {
        return this.bulkManagerClasses.has(objectType);
    }

    public registerLinkManager(linkManager: LinkManager): void {
        this.linkManager.push(linkManager);
    }

    public getLinkManager(objectType: KIXObjectType | string): LinkManager {
        return this.linkManager.find((lm) => lm.objectType === objectType);
    }

    public removeLinkManager(linkManager: LinkManager): void {
        const index = this.linkManager.indexOf(linkManager);
        if (index !== -1) {
            this.linkManager.splice(index, 1);
        }
    }

}
