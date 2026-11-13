/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FormFieldConfiguration } from '../../../../../model/configuration/FormFieldConfiguration';
import { ArticleProperty } from '../../../model/ArticleProperty';
import { Ticket } from '../../../model/Ticket';
import { TicketProperty } from '../../../model/TicketProperty';
import { ArticleFormValue } from './form-values/ArticleFormValue';
import { ObjectFormValue } from '../../../../object-forms/model/FormValues/ObjectFormValue';
import { SelectObjectFormValue } from '../../../../object-forms/model/FormValues/SelectObjectFormValue';
import { ObjectFormValueMapper } from '../../../../object-forms/model/ObjectFormValueMapper';
import { TicketStateFormValue } from './form-values/TicketStateFormValue';
import { OrganisationObjectFormValue } from './form-values/OrganisationObjectFormValue';
import { TicketService } from '../TicketService';
import { QueueFormValue } from './form-values/QueueFormValue';
import { ContactObjectFormValue } from './form-values/ContactObjectFormValue';
import { UserObjectFormValue } from './form-values/UserObjectFormValue';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectProperty } from '../../../../../model/kix/KIXObjectProperty';
import { DynamicField } from '../../../../dynamic-fields/model/DynamicField';
import { DynamicFieldObjectFormValue } from '../../../../object-forms/model/FormValues/DynamicFieldObjectFormValue';
import { ArticleLoader } from '../context/ArticleLoader';
import { Article } from '../../../model/Article';
import { FormConfigurationObject } from '../../../../object-forms/model/FormConfigurationObject';

export class TicketObjectFormValueMapper extends ObjectFormValueMapper<Ticket> {

    public async mapObjectValues(ticket: Ticket): Promise<void> {
        await this.loadSourceObject();

        await super.mapObjectValues(ticket);

        for (const property in ticket) {
            if (!Object.prototype.hasOwnProperty.call(ticket, property)) {
                continue;
            }

            await this.mapTicketAttribute(property, ticket);
        }

        const channelFormValue = this.findFormValue(ArticleProperty.CHANNEL_ID);
        const dfValue = channelFormValue?.formValues.find((fv) => fv.property === KIXObjectProperty.DYNAMIC_FIELDS);
        await (dfValue as DynamicFieldObjectFormValue)?.createDFFormValues();
        for (const formValue of dfValue?.formValues || []) {
            formValue.isControlledByParent = true;
        }
    }

    protected async mapTicketAttribute(property: string, ticket: Ticket): Promise<void> {
        switch (property) {
            case TicketProperty.TITLE:
                this.formValues.push(new ObjectFormValue(property, ticket, this, null));
                break;
            case TicketProperty.OWNER_ID:
            case TicketProperty.RESPONSIBLE_ID:
                this.formValues.push(new UserObjectFormValue(property, ticket, this, null));
                break;
            case TicketProperty.CONTACT_ID:
                this.formValues.push(new ContactObjectFormValue(property, ticket, this, null));
                break;
            case TicketProperty.QUEUE_ID:
                this.formValues.push(new QueueFormValue(property, ticket, this, null));
                break;
            case TicketProperty.ORGANISATION_ID:
                this.formValues.push(new OrganisationObjectFormValue(property, ticket, this, null));
                break;
            case TicketProperty.STATE_ID:
                this.formValues.push(new TicketStateFormValue(property, ticket, this, null));
                break;
            case TicketProperty.ARTICLES:
                const context = ContextService.getInstance().getActiveContext();
                const articleId = context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
                if (articleId) {
                    const article = await ArticleLoader.loadArticle(articleId, ticket?.TicketID);
                    if (article) {
                        // recreate article - do not overwrite reference
                        ticket.Articles = [new Article(article, ticket)];
                    }
                }
                this.formValues.push(new ArticleFormValue(property, ticket, this, null));
                break;
            case TicketProperty.TYPE_ID:
            case TicketProperty.PRIORITY_ID:
                const selectFormValue = new SelectObjectFormValue(property, ticket, this, null);
                const objectType = await TicketService.getInstance().getObjectTypeForProperty(property);
                selectFormValue.objectType = objectType;
                this.formValues.push(selectFormValue);
                break;
            case TicketProperty.LOCK_ID:
                const lockFormValue = new SelectObjectFormValue(property, ticket, this, null);
                const lockObjectType = await TicketService.getInstance().getObjectTypeForProperty(property);
                lockFormValue.objectType = lockObjectType;
                this.formValues.push(lockFormValue);
                break;
            default:
        }
    }

    public async mapFormField(
        field: FormFieldConfiguration, ticket: Ticket, parentFormValue?: ObjectFormValue
    ): Promise<ObjectFormValue> {
        let formValue: ObjectFormValue;

        if (field.property === 'USE_REFERENCED_ATTACHMENTS') {
            const value = field.defaultValue?.value;

            const explicitlyDisabled =
                value === false ||
                value === 0 ||
                value === '0';

            const context = ContextService.getInstance().getActiveContext();
            context?.setAdditionalInformation('USE_REFERENCED_ATTACHMENTS', !explicitlyDisabled);
        } else {
            formValue = await super.mapFormField(field, ticket, parentFormValue);
        }

        return formValue;
    }

    protected async createFormValue(
        property: string, field: FormFieldConfiguration,
        ticket: Ticket, parentFormValue?: ObjectFormValue
    ): Promise<ObjectFormValue> {
        let formValue: ObjectFormValue;
        if (this.isArticleProperty(property)) {
            const articleFormValue = this.formValues.find((fv) => fv.property === TicketProperty.ARTICLES);
            formValue = articleFormValue?.formValues?.find((fv) => fv.property === property);
        }

        if (!formValue) {
            formValue = await super.createFormValue(property, field, ticket);
        }

        return formValue;
    }

    private isArticleProperty(property: string): boolean {
        const articleProperty = Object.keys(ArticleProperty).map((p) => ArticleProperty[p]);
        return articleProperty.some((p) => p === property);
    }

    protected async loadSourceObject(): Promise<void> {
        const context = ContextService.getInstance().getActiveContext();
        const sourceObjectId = context?.getAdditionalInformation('REFERENCED_SOURCE_OBJECT_ID');
        if (sourceObjectId) {
            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.includes = [KIXObjectProperty.DYNAMIC_FIELDS, TicketProperty.ARTICLES];
            const tickets = await KIXObjectService.loadObjects<Ticket>(
                KIXObjectType.TICKET, [sourceObjectId], loadingOptions
            ).catch(() => null);

            if (tickets?.length) {
                this.sourceObject = tickets[0];
            }
        }
    }

    public async getDynamicFieldFormValue(dfName: string): Promise<DynamicFieldObjectFormValue> {
        let formValue: ObjectFormValue;
        const dynamicField = await KIXObjectService.loadDynamicField(dfName).catch((): DynamicField => null);

        if (dynamicField?.ObjectType === KIXObjectType.TICKET) {
            formValue = this.formValues.find((fv) => fv.property === KIXObjectProperty.DYNAMIC_FIELDS);
        } else if (dynamicField?.ObjectType === KIXObjectType.ARTICLE) {
            const channelFormValue = this.findFormValue(ArticleProperty.CHANNEL_ID);
            formValue = channelFormValue?.formValues.find((fv) => fv.property === KIXObjectProperty.DYNAMIC_FIELDS);
        }

        return formValue as DynamicFieldObjectFormValue;
    }

    public rememberFieldOrderByLayout(): void {
        super.rememberFieldOrderByLayout();

        // make sure children position is after parent
        const channelIndex = this.formFieldOrder.findIndex((o) => o.fieldProperty === ArticleProperty.CHANNEL_ID);
        if (channelIndex !== -1) {
            const channelElement = this.formFieldOrder[channelIndex];
            const orderElements: FormConfigurationObject[] = [];
            [
                ArticleProperty.CUSTOMER_VISIBLE,
                ArticleProperty.TO,
                ArticleProperty.CC,
                ArticleProperty.BCC,
                ArticleProperty.ENCRYPT_IF_POSSIBLE,
                ArticleProperty.SUBJECT,
                ArticleProperty.BODY,
                ArticleProperty.ATTACHMENTS
            ].forEach((p) => {
                const propIndex = this.formFieldOrder.findIndex((o) => o.fieldProperty === p);
                if (propIndex !== -1) {
                    const propOrderElement = this.formFieldOrder.splice(propIndex, 1);
                    orderElements.push(...propOrderElement);
                } else {
                    orderElements.push(new FormConfigurationObject(
                        null,
                        channelElement?.pageId,
                        channelElement?.groupId,
                        null, p
                    ));
                }
            });
            this.formFieldOrder.splice(channelIndex + 1, 0, ...orderElements);
        }

        const stateIndex = this.formFieldOrder.findIndex((o) => o.fieldProperty === TicketProperty.STATE_ID);
        if (stateIndex !== -1) {
            const propIndex = this.formFieldOrder.findIndex((o) => o.fieldProperty === TicketProperty.PENDING_TIME);
            if (propIndex !== -1) {
                const propOrderElement = this.formFieldOrder.splice(propIndex, 1);
                this.formFieldOrder.splice(stateIndex + 1, 0, ...propOrderElement);
            } else {
                const channelElement = this.formFieldOrder[channelIndex];
                this.formFieldOrder.splice(stateIndex + 1, 0, new FormConfigurationObject(
                    null,
                    channelElement?.pageId,
                    channelElement?.groupId,
                    null, TicketProperty.PENDING_TIME
                ));
            }
        }
    }

}