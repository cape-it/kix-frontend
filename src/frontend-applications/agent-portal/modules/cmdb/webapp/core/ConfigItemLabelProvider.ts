/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ConfigItem } from '../../model/ConfigItem';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { ConfigItemProperty } from '../../model/ConfigItemProperty';
import { KIXObjectService } from '../../../../modules/base-components/webapp/core/KIXObjectService';
import { ConfigItemClass } from '../../model/ConfigItemClass';
import { TranslationService } from '../../../../modules/translation/webapp/core/TranslationService';
import { SysConfigOption } from '../../../sysconfig/model/SysConfigOption';
import { SysConfigKey } from '../../../sysconfig/model/SysConfigKey';
import { ObjectIcon } from '../../../icon/model/ObjectIcon';
import { VersionProperty } from '../../model/VersionProperty';
import { DynamicFieldValue } from '../../../dynamic-fields/model/DynamicFieldValue';
import { KIXObjectLoadingOptions } from '../../../../model/KIXObjectLoadingOptions';
import { LabelService } from '../../../base-components/webapp/core/LabelService';
import { Label } from '../../../base-components/webapp/core/Label';
import { DynamicFieldTypes } from '../../../dynamic-fields/model/DynamicFieldTypes';
import { KIXObject } from '../../../../model/kix/KIXObject';
import { SysConfigService } from '../../../sysconfig/webapp/core/SysConfigService';
import { PlaceholderService } from '../../../base-components/webapp/core/PlaceholderService';
import { ContactProperty } from '../../../customer/model/ContactProperty';
import { ConfigItemClassAttributeUtil } from './ConfigItemClassAttributeUtil';
import { LinkableObjectLabelProvider } from '../../../links/webapp/core/LinkableObjectLabelProvider';
import { OverlayIcon } from '../../../base-components/webapp/core/OverlayIcon';
import { ModalDescriptor } from '../../../modal/model/ModalDescriptor';
import { GeneralCatalogItem } from '../../../general-catalog/model/GeneralCatalogItem';

export class ConfigItemLabelProvider extends LinkableObjectLabelProvider<ConfigItem> {

    public kixObjectType: KIXObjectType = KIXObjectType.CONFIG_ITEM;
    private classObjectType: RegExp = new RegExp(`${KIXObjectType.CONFIG_ITEM}\\..+`);

    public constructor() {
        super();
        const loadingOptions = new KIXObjectLoadingOptions(
            null, null, null, [ConfigItemProperty.CURRENT_VERSION, VersionProperty.PREPARED_DATA]
        );
        this.objectLoader.setLoadingoptions(KIXObjectType.CONFIG_ITEM, loadingOptions);
    }

    public isLabelProviderForDFType(dfFieldType: string): boolean {
        return dfFieldType === DynamicFieldTypes.CI_REFERENCE || super.isLabelProviderForDFType(dfFieldType);
    }

    public isLabelProviderForType(objectType: KIXObjectType | string): boolean {
        return objectType === this.kixObjectType || Boolean(objectType?.match(this.classObjectType));
    }

    public async getPropertyValueDisplayText(
        property: string, value: any = '', translatable: boolean = true
    ): Promise<string> {
        let displayValue = '';
        switch (property) {
            case ConfigItemProperty.CLASS_ID:
                displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.CONFIG_ITEM_CLASS, value);
                break;
            case ConfigItemProperty.CUR_DEPL_STATE_ID:
            case ConfigItemProperty.CUR_INCI_STATE_ID:
                displayValue = await KIXObjectService.loadDisplayValue(KIXObjectType.GENERAL_CATALOG_ITEM, value);
                break;
            case ConfigItemProperty.VERSIONS:
                if (value && Array.isArray(value)) {
                    displayValue = value.length.toString();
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

    public async getPropertyText(
        property: string, short?: boolean, translatable: boolean = true, configItem?: ConfigItem,
        classIds?: number[]
    ): Promise<string> {
        let displayValue = property;
        switch (property) {
            case ConfigItemProperty.CLASS:
            case ConfigItemProperty.CLASS_ID:
                displayValue = 'Translatable#Class';
                break;
            case ConfigItemProperty.CUR_DEPL_STATE_ID:
            case ConfigItemProperty.CUR_DEPL_STATE:
            case ConfigItemProperty.DEPL_STATE:
                displayValue = 'Translatable#Current deployment state';
                break;
            case ConfigItemProperty.CUR_INCI_STATE_ID:
            case ConfigItemProperty.CUR_INCI_STATE:
            case ConfigItemProperty.INCI_STATE:
                displayValue = 'Translatable#Current incident state';
                break;
            case ConfigItemProperty.VERSIONS:
                displayValue = 'Translatable#Number of version';
                break;
            case ConfigItemProperty.NUMBER:
                const hookConfig: SysConfigOption[] = await KIXObjectService.loadObjects<SysConfigOption>(
                    KIXObjectType.SYS_CONFIG_OPTION, [SysConfigKey.CONFIG_ITEM_HOOK], null, null, true
                ).catch((error): SysConfigOption[] => []);
                displayValue = hookConfig && hookConfig.length ? hookConfig[0].Value : 'CI#';
                break;
            case ConfigItemProperty.NAME:
                displayValue = 'Translatable#Name';
                break;
            case ConfigItemProperty.PREVIOUS_VERSION_SEARCH:
                displayValue = 'Translatable#Include Previous Version';
                break;
            case ConfigItemProperty.DEPL_STATE_TYPE:
                displayValue = 'Translatable#Deployment state type';
                break;
            default:
                displayValue = await this.getAttributePropertyText(property, configItem, classIds);

                if (!displayValue) {
                    displayValue = await super.getPropertyText(property, short, translatable);
                }
        }

        if (displayValue) {
            displayValue = await TranslationService.translate(
                displayValue.toString(), undefined, undefined, !translatable
            );
        }

        return displayValue.toString();
    }

    public async getPropertyIcon(property: string): Promise<string | ObjectIcon> {
        let icon = property;

        switch (property) {
            case ConfigItemProperty.CUR_DEPL_STATE_ID:
                icon = 'kix-icon-productive_active';
                break;
            case ConfigItemProperty.CUR_INCI_STATE_ID:
                icon = 'kix-icon-service_active';
                break;
            case ContactProperty.CREATE_NEW_TICKET:
                icon = 'kix-icon-new-ticket';
                break;
            default:
        }

        return icon;
    }

    public async getDisplayText(
        configItem: ConfigItem, property: string, value?: string, translatable: boolean = true
    ): Promise<string> {
        let displayValue = configItem[property];

        switch (property) {
            case ConfigItemProperty.CUR_DEPL_STATE_ID:
                if (configItem.CurDeplState) {
                    displayValue = configItem.CurDeplState;
                } else if (displayValue) {
                    displayValue = await this.getPropertyValueDisplayText(property, displayValue, translatable);
                    translatable = false;
                }
                break;
            case ConfigItemProperty.CUR_INCI_STATE_ID:
                if (configItem.CurInciState) {
                    displayValue = configItem.CurInciState;
                } else if (displayValue) {
                    displayValue = await this.getPropertyValueDisplayText(property, displayValue, translatable);
                    translatable = false;
                }
                break;
            case ConfigItemProperty.NAME:
                displayValue = configItem.Name;
                break;
            case ConfigItemProperty.NUMBER:
                displayValue = configItem.Number ?
                    configItem.Number : configItem.CurrentVersion ? configItem.CurrentVersion.Number : property;
                break;
            case ConfigItemProperty.CLASS_ID:
            case ConfigItemProperty.CLASS:
                displayValue = await this.getPropertyValueDisplayText(property, displayValue, translatable);
                translatable = false;
                break;
            default:
                const attributes = typeof configItem.getPreparedData === 'function' ? configItem.getPreparedData(property) : null;
                if (attributes && attributes.length > 0) {
                    if (attributes.length > 1) {
                        displayValue = attributes.map((a) => `[${a.DisplayValue}]`).join(' ');
                    } else {
                        displayValue = attributes[0].DisplayValue;
                    }
                } else {
                    displayValue = await this.getPropertyValueDisplayText(property, displayValue, translatable);
                }
        }

        if (displayValue) {
            displayValue = await TranslationService.translate(
                displayValue.toString(), undefined, undefined, !translatable
            );
        }

        return displayValue ? displayValue.toString() : '';
    }

    public isLabelProviderFor(object: ConfigItem | KIXObject): boolean {
        return object instanceof ConfigItem || object?.KIXObjectType === this.kixObjectType;
    }

    public async getObjectText(configItem: ConfigItem, id: boolean = true, name: boolean = true): Promise<string> {
        let displayValue = '';
        if (configItem) {

            let pattern = await SysConfigService.getInstance().getDisplayValuePattern(`${KIXObjectType.CONFIG_ITEM}::${configItem.Class}`);
            if (!pattern) {
                pattern = await SysConfigService.getInstance().getDisplayValuePattern(KIXObjectType.CONFIG_ITEM);
            }

            if (pattern) {
                displayValue = await PlaceholderService.getInstance().replacePlaceholders(pattern, configItem);
            }

            if (!displayValue) {
                if (id) displayValue += await this.getObjectIdText(configItem);
                if (id && name && configItem.Name) displayValue += ' - ';
                if (name && configItem.Name) displayValue += `${configItem.Name}`;
            }
        }

        return displayValue;
    }

    public async getObjectIdText(configItem: ConfigItem): Promise<string> {

        let configItemHook: string = '';

        const hookConfig: SysConfigOption[] = await KIXObjectService.loadObjects<SysConfigOption>(
            KIXObjectType.SYS_CONFIG_OPTION, [SysConfigKey.CONFIG_ITEM_HOOK]
        ).catch((error): SysConfigOption[] => []);

        if (hookConfig && hookConfig.length) {
            configItemHook = hookConfig[0].Value;
        }

        return `${configItemHook}${configItem.Number}`;
    }

    public getObjectIcon(object?: ConfigItem): string | ObjectIcon {
        if (!object) {
            return this.getObjectTypeIcon();
        }
        const ciClass = new ConfigItemClass();
        ciClass.ID = object.ClassID;
        ciClass.Name = object.Class;
        return LabelService.getInstance().getObjectIcon(ciClass) || this.getObjectTypeIcon();
    }

    public getObjectTypeIcon(): string | ObjectIcon {
        return 'kix-icon-ci';
    }

    public async getObjectTooltip(configItem: ConfigItem, translatable: boolean = true): Promise<string> {
        const toolTip = configItem.CurrentVersion && configItem.CurrentVersion.Name ?
            configItem.CurrentVersion.Name : configItem.Number;
        if (translatable) {
            return await TranslationService.translate(toolTip);
        }
        return toolTip;
    }

    public async getObjectName(plural?: boolean, translatable: boolean = true): Promise<string> {
        if (translatable) {
            return await TranslationService.translate(
                plural ? 'Translatable#Config Items' : 'Translatable#Config Item'
            );
        }
        return plural ? 'Config Items' : 'Config Item';
    }

    public async getIcons(
        configItem: ConfigItem, property: string, value?: string | number
    ): Promise<Array<string | ObjectIcon>> {
        const icons = [];

        if (configItem) {
            value = configItem[property];
        }

        switch (property) {
            case ConfigItemProperty.CUR_DEPL_STATE_ID:
            case ConfigItemProperty.CUR_INCI_STATE_ID:
                if (value !== undefined && value !== null) {
                    const tooltip = await KIXObjectService.loadObjects<GeneralCatalogItem>(
                        KIXObjectType.GENERAL_CATALOG_ITEM, [value], null, null, false
                    );
                    icons.push(new ObjectIcon(null, KIXObjectType.GENERAL_CATALOG_ITEM, value, null, null, null, `${tooltip?.[0]?.Name}`));
                }
                break;
            case ConfigItemProperty.CLASS_ID:
                const icon = await this.getCIClassIcon(configItem);
                icons.push(icon);
            default:
        }
        return icons;
    }

    private async getCIClassIcon(configItem: ConfigItem): Promise<ObjectIcon> {
        const ciClass = await KIXObjectService.loadObjects<ConfigItemClass>(
            KIXObjectType.CONFIG_ITEM_CLASS, [configItem.ClassID], null, null, false
        );
        return LabelService.getInstance().getObjectIcon(ciClass[0]) as ObjectIcon;
    }

    public async createLabelsFromDFValue(dfValue: DynamicFieldValue, ignoreDF?: boolean): Promise<Label[]> {
        const dynamicField = dfValue && dfValue.ID ? await KIXObjectService.loadDynamicField(
            dfValue.Name ? dfValue.Name : null,
            dfValue.ID ? Number(dfValue.ID) : null
        ) : null;

        if (ignoreDF || (dynamicField && dynamicField.FieldType === DynamicFieldTypes.CI_REFERENCE)) {
            if (Array.isArray(dfValue.Value)) {
                const promises = dfValue.Value.map(
                    (v) => this.objectLoader.queue<ConfigItem>(KIXObjectType.CONFIG_ITEM, v)
                );
                const result = await Promise.allSettled(promises);
                const configItems = result.filter((r) => r.status === 'fulfilled').map((r) => r.value);

                const labelPromises = configItems.map((ci) => this.getLabelByObject(ci));
                const labelResult = await Promise.allSettled(labelPromises);
                const labels = labelResult.filter((r) => r.status === 'fulfilled').map((r) => r.value);
                return labels;
            }
        }
        return null;
    }

    public async getLabelByObject(asset: ConfigItem): Promise<Label> {
        const ciIcon = await LabelService.getInstance().getIcons(
            asset, ConfigItemProperty.CLASS_ID
        );
        const incidentIcons = await LabelService.getInstance().getIcons(
            asset, ConfigItemProperty.CUR_INCI_STATE_ID
        );
        const deploymentIcon = await LabelService.getInstance().getIcons(
            asset, ConfigItemProperty.CUR_DEPL_STATE_ID
        );
        const label = new Label(
            asset, asset.ConfigItemID, ciIcon?.[0],
            asset.Name, null, asset.Name, true, [...incidentIcons, ...deploymentIcon]
        );

        const assetName = await LabelService.getInstance().getObjectText(asset);

        label.modalDescriptor = new ModalDescriptor(
            'config-item-info', { configItem: asset }, assetName
        );
        return label;
    }

    private async getAttributePropertyText(
        property: string, configItem?: ConfigItem, classIds?: number[]
    ): Promise<string> {
        let displayValue = null;
        if (configItem) {
            const attributes = configItem?.getPreparedData(property);

            if (attributes?.length) {
                displayValue = attributes[0].Label;
            }
        }

        if (
            !displayValue
            && classIds?.length
        ) {
            const attribute = await ConfigItemClassAttributeUtil.getAttributebyProperty(property, classIds);

            if (attribute) {
                displayValue = attribute.Name;
            }
        }
        return displayValue;
    }

    public async getModalDescriptor(
        objectType: KIXObjectType | string, objectId: number | string, property?: string
    ): Promise<ModalDescriptor> {
        const asset = await this.objectLoader.queue<ConfigItem>(KIXObjectType.CONFIG_ITEM, objectId);
        const assetName = await LabelService.getInstance().getObjectText(asset);
        const modalDescriptor = new ModalDescriptor('config-item-info', { configItem: asset }, assetName);
        return modalDescriptor;
    }
}
