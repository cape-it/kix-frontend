/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { BulkService } from '../../core/BulkService';
import { LabelService } from '../../../../../modules/base-components/webapp/core/LabelService';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { IdService } from '../../../../../model/IdService';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../../model/kix/KIXObject';

class Component extends AbstractMarkoComponent<ComponentState> {

    private listenerId: string;
    private objectType: KIXObjectType | string;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState(input.instanceId);
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.instanceId = input.instanceId;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.listenerId = IdService.generateDateBasedId();
        this.context?.registerListener(this.listenerId, {
            additionalInformationChanged: () => null,
            filteredObjectListChanged: () => null,
            objectChanged: () => null,
            objectListChanged: () => this.update(),
            scrollInformationChanged: () => null,
            sidebarLeftToggled: () => null,
            sidebarRightToggled: () => null,
        });

        await this.initBulkManager();
        this.state.prepared = true, 200;
    }

    public onDestroy(): void {
        this.context.unregisterListener(this.listenerId);

        if (this.state.bulkManager) {
            BulkService.getInstance().destroyBulkManager(this.state.bulkManager);
        }
    }

    private async initBulkManager(): Promise<void> {
        const objects = await this.context?.getObjectList(null);
        if (Array.isArray(objects) && objects.length) {
            await this.setTitle();
            this.objectType = objects[0].KIXObjectType;
            this.state.bulkManager = BulkService.getInstance().getBulkManager(this.objectType);
            this.state.bulkManager.init(objects);
        }
    }

    private async update(): Promise<void> {
        const objects = await this.context?.getObjectList(null);
        const objectType = objects?.[0]?.KIXObjectType;

        // check if the object type has changed, e.g. from Ticket to Asset
        if (objectType !== this.objectType) {
            this.state.prepared = false;
            BulkService.getInstance().destroyBulkManager(this.state.bulkManager);
            await this.initBulkManager();
            this.state.prepared = true;
        } else {
            this.state.bulkManager.objects = objects;
        }

        setTimeout(() => {
            const bulkFormComponent = (this as any).getComponent('bulk-form');
            bulkFormComponent?.update();
        }, 100);
    }

    private async setTitle(): Promise<void> {
        const objectName = await LabelService.getInstance().getObjectName(this.objectType, true);
        this.state.title = await TranslationService.translate('Translatable#Bulk Action: {0}', [objectName]);
        this.state.icon = LabelService.getInstance().getObjectIconForType(this.objectType);
    }
}

module.exports = Component;
