/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObject } from '../../../../../model/kix/KIXObject';
import { KIXObjectProperty } from '../../../../../model/kix/KIXObjectProperty';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { ContextMode } from '../../../../../model/ContextMode';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { Label } from '../../../../base-components/webapp/core/Label';
import { LabelService } from '../../../../base-components/webapp/core/LabelService';
import { DynamicFieldTypes } from '../../../model/DynamicFieldTypes';
import { DynamicFieldValue } from '../../../model/DynamicFieldValue';
import { ComponentState } from './ComponentState';
import { DynamicFieldService } from '../../core/DynamicFieldService';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {

    private name: string;
    private object: KIXObject;
    private updateTimeout: ReturnType<typeof setTimeout> = null;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.name = input.name;
        this.object = input.object;
        this.update();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    private update(): void {
        if (this.updateTimeout) {
            clearTimeout(this.updateTimeout);
        }

        setTimeout(async () => {
            if (!this.object) {
                const contextObject = await this.context.getObject();
                if (contextObject) {
                    const loadedObjects = await KIXObjectService.loadObjects(
                        contextObject.KIXObjectType, [contextObject.ObjectId],
                        new KIXObjectLoadingOptions(null, null, null, [KIXObjectProperty.DYNAMIC_FIELDS])
                    );
                    if (Array.isArray(loadedObjects) && loadedObjects.length) {
                        this.object = loadedObjects[0];
                    }
                }
            }

            if (this.name && this.object) {
                this.state.field = await KIXObjectService.loadDynamicField(this.name);
                await this.createDynamicFieldInfos();
            }
            this.state.prepared = true;
        }, 200);
    }

    private async createDynamicFieldInfos(): Promise<void> {
        if (this.state.field && this.object) {
            let dynamicFields = this.object.DynamicFields;
            if (!Array.isArray(this.object.DynamicFields)) {
                const objectsWithDF = await KIXObjectService.loadObjects(
                    this.object.KIXObjectType, [this.object.ObjectId],
                    new KIXObjectLoadingOptions(null, null, null, [KIXObjectProperty.DYNAMIC_FIELDS])
                );

                if (Array.isArray(objectsWithDF) && objectsWithDF.length) {
                    dynamicFields = objectsWithDF[0].DynamicFields;
                }
            }

            const dfValue = dynamicFields
                ? dynamicFields.find((dfv) => dfv.Name === this.state.field?.Name)
                : null;
            this.state.dfValue = dfValue;
            if (dfValue) {
                if (this.state.field?.FieldType === DynamicFieldTypes.CHECK_LIST) {
                    this.setCheckListValues(dfValue);
                }
                else if (this.state.field?.FieldType === DynamicFieldTypes.TABLE) {
                    this.setTableValues(dfValue);
                }
                else if (this.state.field?.FieldType === DynamicFieldTypes.CI_REFERENCE) {
                    await this.setAssetValues(dfValue);
                } else if (this.state.field?.FieldType === DynamicFieldTypes.TEXT_AREA) {
                    await this.setTextAreaValues(dfValue);
                } else {
                    await this.setTextValues(dfValue);
                }
            }
        }
    }

    private setCheckListValues(dfValue: DynamicFieldValue): void {
        if (dfValue.Value && Array.isArray(dfValue.Value) && dfValue.Value[0]) {
            this.state.checklist = DynamicFieldService.parseChecklist(dfValue.Value[0]);
        }
    }

    private setTableValues(dfValue: DynamicFieldValue): void {
        if (dfValue.Value && Array.isArray(dfValue.Value) && dfValue.Value[0]) {
            this.state.table = JSON.parse(dfValue.Value[0]);
        }
    }

    private async setAssetValues(dfValue: DynamicFieldValue): Promise<void> {
        this.state.labels = await LabelService.getInstance().createLabelsFromDFValue(
            this.object.KIXObjectType, dfValue
        );
    }

    private async setTextAreaValues(dfValue: DynamicFieldValue): Promise<void> {
        if (!Array.isArray(this.state.dfValue.Value)) {
            this.state.dfValue.Value = [this.state.dfValue.Value];
        }
        const values = [];
        for (const value of this.state.dfValue.Value) {
            const translatedText = await TranslationService.translate(value);
            values.push(BrowserUtil.prepareItemHTML(translatedText));
        }

        this.state.textareaValues = values;
        await this.setTextValues(dfValue);
    }

    private async setTextValues(dfValue: DynamicFieldValue): Promise<void> {
        let labels = await LabelService.getInstance().createLabelsFromDFValue(
            this.object.KIXObjectType, dfValue
        );
        if (!labels) {
            const value = await LabelService.getInstance().getDFDisplayValues(
                this.object.KIXObjectType, dfValue
            );
            if (Array.isArray(value[0])) {
                labels = value[0].map((v, i) => new Label(null, value[2][i], null, v, null, v));
            }
        }
        this.state.labels = labels;
    }

    public labelClicked(label: Label): void {
        if (label?.id && label?.object) {
            const contextDescriptorList = ContextService.getInstance().getContextDescriptors(ContextMode.DETAILS);
            for (const contextDescriptor of (contextDescriptorList)) {
                if (contextDescriptor.isContextFor(label.object.KIXObjectType)) {
                    ContextService.getInstance().setActiveContext(contextDescriptor.contextId, label.id);
                    return;
                }
            }
        }
    }

    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
