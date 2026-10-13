/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { LabelProvider } from '../../../../modules/base-components/webapp/core/LabelProvider';
import { Queue } from '../../model/Queue';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { QueueProperty } from '../../model/QueueProperty';
import { TranslationService } from '../../../../modules/translation/webapp/core/TranslationService';
import { ObjectIcon } from '../../../icon/model/ObjectIcon';
import { KIXObjectProperty } from '../../../../model/kix/KIXObjectProperty';
import { KIXObjectService } from '../../../../modules/base-components/webapp/core/KIXObjectService';
import { SystemAddress } from '../../../system-address/model/SystemAddress';
import { LabelService } from '../../../../modules/base-components/webapp/core/LabelService';
import { FollowUpType } from '../../model/FollowUpType';
import { KIXObject } from '../../../../model/kix/KIXObject';

export class QueueLabelProvider extends LabelProvider<Queue> {

    public kixObjectType: KIXObjectType = KIXObjectType.QUEUE;

    public isLabelProviderFor(object: KIXObject): boolean {
        return object instanceof Queue || object?.KIXObjectType === this.kixObjectType;
    }

    public isLabelProviderForType(objectType: KIXObjectType): boolean {
        return objectType === this.kixObjectType;
    }

    public async getPropertyText(property: string, short?: boolean, translatable: boolean = true): Promise<string> {
        let displayValue = property;
        switch (property) {
            case QueueProperty.NAME:
                displayValue = 'Translatable#Name';
                break;
            case QueueProperty.FULLNAME:
                displayValue = 'Translatable#Fullname';
                break;
            case QueueProperty.SYSTEM_ADDRESS_ID:
                displayValue = 'Translatable#Sender Address (Email)';
                break;
            case QueueProperty.UNLOCK_TIMEOUT:
                displayValue = short ? 'Translatable#Unlock Timeout (min)' : 'Translatable#Unlock Timeout';
                break;
            case QueueProperty.FOLLOW_UP_ID:
                displayValue = 'Translatable#Follow Up on Tickets';
                break;
            case QueueProperty.FOLLOW_UP_LOCK:
                displayValue = 'Translatable#Follow Up Ticket Lock';
                break;
            case QueueProperty.PARENT_ID:
                displayValue = 'Translatable#Parent Queue';
                break;
            case QueueProperty.QUEUE_ID:
                displayValue = 'Translatable#ID';
                break;
            default:
                displayValue = await super.getPropertyText(property, short, translatable);
        }

        if (displayValue) {
            displayValue = await TranslationService.translate(
                displayValue.toString(), undefined, undefined, !translatable
            );
        }

        return displayValue;
    }

    public async getPropertyIcon(property: string): Promise<string | ObjectIcon> {
        return;
    }

    public async getDisplayText(
        queue: Queue, property: string, defaultValue?: string, translatable: boolean = true
    ): Promise<string> {
        let displayValue = typeof defaultValue !== 'undefined' && defaultValue !== null
            ? defaultValue : queue[property];

        switch (property) {
            case QueueProperty.QUEUE_ID:
            case 'ICON':
                displayValue = queue.Name;
                break;
            case QueueProperty.VALID:
                displayValue = await this.getPropertyValueDisplayText(
                    KIXObjectProperty.VALID_ID, queue.ValidID, translatable
                );
                break;
            case QueueProperty.PARENT:
                displayValue = await this.getPropertyValueDisplayText(
                    QueueProperty.PARENT_ID, queue.ParentID, translatable
                );
                break;
            case QueueProperty.SYSTEM_ADDRESS:
                displayValue = await this.getPropertyValueDisplayText(
                    QueueProperty.SYSTEM_ADDRESS_ID, queue.SystemAddressID, translatable
                );
                break;
            case QueueProperty.FOLLOW_UP:
                displayValue = await this.getPropertyValueDisplayText(
                    QueueProperty.FOLLOW_UP_ID, queue.FollowUpID, translatable
                );
                break;
            default:
                displayValue = await super.getDisplayText(queue, property, displayValue, translatable);
        }

        if (displayValue) {
            displayValue = await TranslationService.translate(
                displayValue.toString(), undefined, undefined, !translatable
            );
        }

        return displayValue ? displayValue.toString() : '';
    }

    public async getPropertyValueDisplayText(
        property: string, value: string | number, translatable: boolean = true
    ): Promise<string> {
        let displayValue = value;
        switch (property) {
            case QueueProperty.FULLNAME:
                displayValue = await QueueLabelProvider.getQueueFullname(null, value?.toString());
                break;
            case QueueProperty.SYSTEM_ADDRESS_ID:
                if (value) {
                    displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.SYSTEM_ADDRESS, value);
                }
                break;
            case QueueProperty.FOLLOW_UP_ID:
                if (value) {
                    displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.FOLLOW_UP_TYPE, value);
                }
                break;
            case QueueProperty.FOLLOW_UP_LOCK:
                displayValue = value === 1 ? 'Translatable#Yes' : 'Translatable#No';
                break;
            case QueueProperty.UNLOCK_TIMEOUT:
                if (value) {
                    const minuteString = translatable ?
                        await TranslationService.translate('Translatable#Minutes') : 'Minutes';
                    displayValue = `${value} ${minuteString}`;
                }
                break;
            case QueueProperty.PARENT_ID:
                if (value) {
                    displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.QUEUE, value);
                }
                break;
            default:
                displayValue = await super.getPropertyValueDisplayText(property, value, translatable);
        }

        if (displayValue) {
            displayValue = await TranslationService.translate(
                displayValue.toString(), undefined, undefined, !translatable
            );
        }

        return displayValue ? displayValue.toString() : '';
    }

    public getDisplayTextClasses(queue: Queue, property: string): string[] {
        return [];
    }

    public getObjectClasses(queue: Queue): string[] {
        return [];
    }

    public async getObjectText(
        queue: Queue, id?: boolean, title?: boolean, translatable: boolean = true): Promise<string> {
        return translatable ? await TranslationService.translate(queue.Name) : queue.Name;
    }

    public getObjectAdditionalText(queue: Queue): string {
        return null;
    }

    public getObjectIcon(queue?: Queue): string | ObjectIcon {
        return new ObjectIcon(null, KIXObjectType.QUEUE, queue.QueueID, null, null, 'far fa-folder-open');
    }

    public async getObjectName(plural?: boolean, translatable: boolean = true): Promise<string> {
        if (translatable) {
            return await TranslationService.translate(
                plural ? 'Translatable#Queues' : 'Translatable#Queue'
            );
        }
        return plural ? 'Queues' : 'Queue';
    }

    public async getObjectTooltip(queue: Queue, translatable: boolean = true): Promise<string> {
        if (translatable) {
            return await TranslationService.translate(queue.Name);
        }
        return queue.Name;
    }

    public async getIcons(
        queue: Queue, property: string, value?: string | number
    ): Promise<Array<string | ObjectIcon>> {
        if (property === QueueProperty.QUEUE_ID || property === 'ICON') {
            return [this.getObjectIcon(queue)];
        }
        if (property === QueueProperty.FOLLOW_UP_ID) {
            return [new ObjectIcon(null, 'FollowUpType', value)];
        }
        return null;
    }

    public static async getQueueFullname(queue?: Queue, fullname?: string): Promise<string> {
        const split = queue?.Fullname?.split('::') || fullname?.split('::') || [];

        const nameParts: string[] = [];
        for (const s of split) {
            const value = await TranslationService.translate(s);
            nameParts.push(value);
        }
        return nameParts.join(' / ');
    }

}
