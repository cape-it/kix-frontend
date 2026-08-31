/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FormFieldConfiguration } from '../../../../../../model/configuration/FormFieldConfiguration';
import { Attachment } from '../../../../../../model/kix/Attachment';
import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../../model/KIXObjectLoadingOptions';
import { ContextService } from '../../../../../base-components/webapp/core/ContextService';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { FormValueProperty } from '../../../../../object-forms/model/FormValueProperty';
import { ObjectFormValue } from '../../../../../object-forms/model/FormValues/ObjectFormValue';
import { ObjectFormValueMapper } from '../../../../../object-forms/model/ObjectFormValueMapper';
import { Article } from '../../../../model/Article';
import { ArticleLoadingOptions } from '../../../../model/ArticleLoadingOptions';
import { ArticleProperty } from '../../../../model/ArticleProperty';

export class ArticleAttachmentFormValue extends ObjectFormValue<Attachment[]> {

    objectBindingId: string;

    public options: Array<[string, any]> = [];
    private initDone: boolean = false;

    public constructor(
        public property: string,
        article: Article,
        objectValueMapper: ObjectFormValueMapper,
        public parent: ObjectFormValue,
    ) {
        super(property, article, objectValueMapper, parent);
        this.inputComponentId = 'attachment-form-input';

        // FIXME: do not use object values - done in initFormValue, to prevent duplicates
        this.value = null;
    }

    public async initFormValueByField(field: FormFieldConfiguration): Promise<void> {
        await super.initFormValueByField(field);

        const multiUpload = field?.options.find((o) => o.option === 'MULTI_FILES');
        if (multiUpload) {
            this.options.push([multiUpload.option, multiUpload.value]);
        }

        const mimeTypes = field?.options.find((o) => o.option === 'MimeTypes');
        if (mimeTypes) {
            this.options.push([mimeTypes.option, mimeTypes.value]);
        }
    }

    public async initFormValue(): Promise<void> {
        await super.initFormValue();

        const newValue = [];

        // use predefined value
        if (Array.isArray(this.value) && this.value.length) {
            newValue.push(...this.value);
        }

        if (!this.initDone) {
            this.initDone = true;
            const context = ContextService.getInstance().getActiveContext();
            const updateArticleId = context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
            const useRefArticleAttachments = context?.getAdditionalInformation('USE_REFERENCED_ATTACHMENTS');

            // if no prefedined value is set on update or the referenced attachments should implicitly be used, add them
            if ((!newValue.length && updateArticleId) || useRefArticleAttachments) {
                const article = updateArticleId ? await this.getUpdateArticle() : await this.getReferencedArticle();
                if (article) {
                    newValue.push(...article.getAttachments());
                }
            }
        }

        const channelFV = this.objectValueMapper.findFormValue(ArticleProperty.CHANNEL_ID);
        if (channelFV?.enabled) {
            await this.handleEnable(channelFV.value, true);
        }

        await this.setFormValue(newValue, true);
    }

    public async postInitFormValue(): Promise<void> {
        this.objectBindingId = this.object?.addBinding(ArticleProperty.CHANNEL_ID, async (value: number) => {
            this.handleEnable(value);
        });
    }

    public destroy(): void {
        if (this.objectBindingId) {
            this.objectValueMapper.object.removeBindings([this.objectBindingId]);
        }
        super.destroy();
    }

    private async handleEnable(channelId: number, byInit?: boolean): Promise<void> {
        if (channelId || this.objectValueMapper.objectFormHandler.configurationMode) {

            // use default if given
            if (!this.value && this.defaultValue) {
                await this.setFormValue(this.defaultValue);
            }

            await this.enable();

            if (this.fieldId) {
                this.isConfigurable = true;
            }
        } else {
            await this.disable(!byInit);
            this.setNewInitialState(FormValueProperty.VISIBLE, false);
            this.setNewInitialState(FormValueProperty.ENABLED, false);
            this.isConfigurable = false;
        }
    }

    private async getUpdateArticle(): Promise<Article> {
        const context = ContextService.getInstance().getActiveContext();
        const articleId = context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
        const refTicketId = context?.getObjectId();
        const article = await this.loadReferencedArticle(Number(refTicketId), Number(articleId));
        return article;
    }

    private async getReferencedArticle(): Promise<Article> {
        const context = ContextService.getInstance().getActiveContext();

        const refArticleId = context?.getAdditionalInformation(ArticleProperty.REFERENCED_ARTICLE_ID);
        if (refArticleId) {
            const refTicketId = context?.getObjectId();
            const loadedArticle = await this.loadReferencedArticle(Number(refTicketId), Number(refArticleId));

            if (loadedArticle) {
                return loadedArticle;
            }
        }

        const article = context?.getAdditionalInformation('REFERENCED_ARTICLE');
        return article;
    }

    private async loadReferencedArticle(refTicketId: number, refArticleId: number): Promise<Article> {
        let article: Article;
        if (refArticleId && refTicketId) {
            const articles = await KIXObjectService.loadObjects<Article>(
                KIXObjectType.ARTICLE, [refArticleId], new KIXObjectLoadingOptions(
                    null, null, null, [ArticleProperty.ATTACHMENTS]
                ),
                new ArticleLoadingOptions(refTicketId), true
            ).catch(() => [] as Article[]);
            article = articles.find((a) => a.ArticleID === refArticleId);
        }
        return article;
    }

    public async setFormValue(value: any, force?: boolean): Promise<void> {
        if (Array.isArray(value) && value.length === 0) {
            value = null;
        }

        await super.setFormValue(value, force);
    }

}