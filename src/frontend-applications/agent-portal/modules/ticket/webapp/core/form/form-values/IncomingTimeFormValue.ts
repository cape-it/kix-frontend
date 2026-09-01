/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../../model/KIXObjectLoadingOptions';
import { ContextService } from '../../../../../base-components/webapp/core/ContextService';
import { DateTimeUtil } from '../../../../../base-components/webapp/core/DateTimeUtil';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { LabelService } from '../../../../../base-components/webapp/core/LabelService';
import { FormValueProperty } from '../../../../../object-forms/model/FormValueProperty';
import { DateTimeFormValue } from '../../../../../object-forms/model/FormValues/DateTimeFormValue';
import { Article } from '../../../../model/Article';
import { ArticleLoadingOptions } from '../../../../model/ArticleLoadingOptions';
import { ArticleProperty } from '../../../../model/ArticleProperty';

export class IncomingTimeFormValue extends DateTimeFormValue {

    objectBindingId: string;

    public async initFormValue(): Promise<void> {
        let value: Date;

        const article = await this.getReferencedArticle();
        if (article) {
            const date = new Date(Number(article.IncomingTime) * 1000);
            value = date;
        }

        this.label = await LabelService.getInstance().getPropertyText(
            ArticleProperty.INCOMING_TIME, KIXObjectType.ARTICLE
        );

        await super.setFormValue(value);

        const channelFV = this.objectValueMapper.findFormValue(ArticleProperty.CHANNEL_ID);
        if (channelFV?.enabled) {
            await this.handleEnable(channelFV.value, true);
        }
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
        // only needed on article update
        const articleUpdateID = this.context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
        if (articleUpdateID && (channelId || this.objectValueMapper.objectFormHandler.configurationMode)) {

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

    private async getReferencedArticle(): Promise<Article> {
        const context = ContextService.getInstance().getActiveContext();
        let article = context.getAdditionalInformation('REFERENCED_ARTICLE');

        const refArticleId = context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
        if (!article && refArticleId) {
            const refTicketId = context?.getObjectId();
            article = await this.loadReferencedArticle(Number(refTicketId), refArticleId);
        }

        return article;
    }

    public async setFormValue(value: any, force?: boolean): Promise<void> {
        if (!isNaN(value)) {
            value = new Date(Number(value));
        }
        return super.setFormValue(value, force);
    }

    public setObjectValue(value: any): Promise<void> {
        if (value) {
            value = DateTimeUtil.getKIXDateTimeString(value);
        }
        return super.setObjectValue(value);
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

}
