/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { LabelProvider } from '../../../../modules/base-components/webapp/core/LabelProvider';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { TranslationService } from '../../../../modules/translation/webapp/core/TranslationService';
import { ObjectIcon } from '../../../icon/model/ObjectIcon';
import { DynamicField } from '../../model/DynamicField';
import { DynamicFieldProperty } from '../../model/DynamicFieldProperty';
import { KIXObjectService } from '../../../base-components/webapp/core/KIXObjectService';
import { SysConfigOption } from '../../../sysconfig/model/SysConfigOption';
import { SysConfigKey } from '../../../sysconfig/model/SysConfigKey';
import { KIXObject } from '../../../../model/kix/KIXObject';

export class DynamicFieldLabelProvider extends LabelProvider<DynamicField> {

    public kixObjectType: KIXObjectType = KIXObjectType.DYNAMIC_FIELD;

    public isLabelProviderFor(object: DynamicField | KIXObject): boolean {
        return object instanceof DynamicField || object?.KIXObjectType === this.kixObjectType;
    }

    public isLabelProviderForType(objectType: KIXObjectType | string): boolean {
        return objectType === KIXObjectType.DYNAMIC_FIELD || objectType === KIXObjectType.DYNAMIC_FIELD_VALUE;
    }

    public async getPropertyText(property: string, short?: boolean, translatable: boolean = true): Promise<string> {
        let displayValue: string;
        switch (property) {
            case DynamicFieldProperty.NAME:
                displayValue = 'Translatable#Name';
                break;
            case DynamicFieldProperty.LABEL:
                displayValue = 'Translatable#Label';
                break;
            case DynamicFieldProperty.FIELD_TYPE:
                displayValue = 'Translatable#Field Type';
                break;
            case DynamicFieldProperty.OBJECT_TYPE:
                displayValue = 'Translatable#Object Type';
                break;
            case DynamicFieldProperty.INTERNAL_FIELD:
                displayValue = 'Translatable#Internal Field';
                break;
            case DynamicFieldProperty.CUSTOMER_VISIBLE:
                displayValue = 'Translatable#Show in Customer Portal';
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

    public async getDisplayText(
        dynamicField: DynamicField, property: string, value?: string, translatable: boolean = true
    ): Promise<string> {
        let displayValue = dynamicField[property];

        switch (property) {
            case DynamicFieldProperty.FIELD_TYPE:
                if (dynamicField?.FieldTypeDisplayName) {
                    displayValue = dynamicField.FieldTypeDisplayName;
                } else {
                    displayValue = await TranslationService.translate(value);
                }
                break;
            default:
                displayValue = await super.getDisplayText(dynamicField, property, displayValue, translatable);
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
        let displayValue;
        switch (property) {
            case DynamicFieldProperty.INTERNAL_FIELD:
                displayValue = value && value === 1 ? 'Translatable#Yes' : 'Translatable#No';
                break;
            case DynamicFieldProperty.CUSTOMER_VISIBLE:
                displayValue = value ? 'Translatable#Yes' : 'Translatable#No';
                break;
            case DynamicFieldProperty.FIELD_TYPE:
                displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.DYNAMIC_FIELD_TYPE, value);
                break;
            case DynamicFieldProperty.OBJECT_TYPE:
                displayValue = value;
                if (value) {
                    const objectTypeConfigs = await KIXObjectService.loadObjects<SysConfigOption>(
                        KIXObjectType.SYS_CONFIG_OPTION, [`${SysConfigKey.DYNAMIC_FIELD_OBJECT_TYPE}###${value}`],
                        null, null, true
                    ).catch(() => [] as SysConfigOption[]);

                    if (objectTypeConfigs && objectTypeConfigs.length && objectTypeConfigs[0].Value) {
                        displayValue = objectTypeConfigs[0].Value.DisplayName;
                    }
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

    public async getObjectText(
        dynamicField: DynamicField, id?: boolean, title?: boolean, translatable: boolean = true): Promise<string> {
        return translatable ? await TranslationService.translate(dynamicField.Name) : dynamicField.Name;
    }

    public getObjectIcon(dynamicField?: DynamicField): string | ObjectIcon {
        return new ObjectIcon(null, 'DynamicField', dynamicField.ID);
    }

    public async getObjectName(plural?: boolean, translatable: boolean = true): Promise<string> {
        if (translatable) {
            return await TranslationService.translate(
                plural ? 'Translatable#Dynamic Fields' : 'Translatable#Dynamic Field'
            );
        }
        return plural ? 'Dynamic Fields' : 'Dynamic Field';
    }

    public async getObjectTooltip(dynamicField: DynamicField, translatable: boolean = true): Promise<string> {
        if (translatable) {
            return await TranslationService.translate(dynamicField.Name);
        }
        return dynamicField.Name;
    }

    public async getIcons(
        dynamicField: DynamicField, property: string, value?: number | string
    ): Promise<Array<string | ObjectIcon>> {
        if (property === DynamicFieldProperty.ID || property === 'ICON') {
            return [new ObjectIcon(null, 'DynamicField', dynamicField.ID)];
        } else if (property === DynamicFieldProperty.INTERNAL_FIELD) {
            return dynamicField && dynamicField.InternalField === 1 ? ['kix-icon-check'] : [];
        } else if (property === DynamicFieldProperty.CUSTOMER_VISIBLE) {
            return dynamicField && dynamicField.CustomerVisible ? ['kix-icon-check'] : [];
        } else if (property === DynamicFieldProperty.OBJECT_TYPE) {
            const type = dynamicField ? dynamicField.ObjectType : value;
            if (type) {
                return type === KIXObjectType.TICKET ? ['kix-icon-ticket']
                    : type === KIXObjectType.FAQ_ARTICLE ? ['kix-icon-faq'] : null;
            }
        }
        return null;
    }

    public async getPropertyIcon(property: string): Promise<string | ObjectIcon> {
        if (property === DynamicFieldProperty.CUSTOMER_VISIBLE) {
            return 'kix-icon-men';
        }
        return null;
    }

}
