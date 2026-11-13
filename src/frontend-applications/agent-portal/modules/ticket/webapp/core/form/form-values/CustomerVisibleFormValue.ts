/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { BrowserUtil } from '../../../../../base-components/webapp/core/BrowserUtil';
import { ContextService } from '../../../../../base-components/webapp/core/ContextService';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { FormValueProperty } from '../../../../../object-forms/model/FormValueProperty';
import { BooleanFormValue } from '../../../../../object-forms/model/FormValues/BooleanFormValue';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { Article } from '../../../../model/Article';
import { ArticleLoadingOptions } from '../../../../model/ArticleLoadingOptions';
import { ArticleProperty } from '../../../../model/ArticleProperty';

export class CustomerVisibleFormValue extends BooleanFormValue {

    objectBindingId: string;

    public async initFormValue(): Promise<void> {
        await super.initFormValue();

        if (!this.hint) {
            this.hint = await TranslationService.translate('Translatable#Helptext_Tickets_TicketCreate_CustomerVisible');
        }

        if (this.defaultValue) {
            if (Array.isArray(this.defaultValue) && this.defaultValue?.length) {
                await this.setFormValue(this.defaultValue[0]);
            } else {
                await this.setFormValue(this.defaultValue);
            }
        } else {
            const article = await this.getReferencedArticle();
            if (article) {
                this.value = article?.CustomerVisible;
            }
        }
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

    private async getReferencedArticle(): Promise<Article> {
        const context = ContextService.getInstance().getActiveContext();
        let article: Article = context?.getAdditionalInformation('REFERENCED_ARTICLE');

        const refArticleId = context?.getAdditionalInformation(ArticleProperty.REFERENCED_ARTICLE_ID);
        if (!article && refArticleId) {
            const refTicketId = context?.getObjectId();
            article = await this.loadReferencedArticle(Number(refTicketId), refArticleId);
        }

        return article;
    }

    private async loadReferencedArticle(refTicketId: number, refArticleId: number): Promise<Article> {
        let article: Article;
        if (refArticleId && refTicketId) {
            const articles = await KIXObjectService.loadObjects<Article>(
                KIXObjectType.ARTICLE, [refArticleId], null,
                new ArticleLoadingOptions(refTicketId), true
            ).catch(() => [] as Article[]);
            article = articles.find((a) => a.ArticleID === refArticleId);
        }
        return article;
    }

    public async setObjectValue(value: any): Promise<void> {
        await super.setObjectValue(BrowserUtil.isBooleanTrue(value) ? 1 : 0);
    }

    public async setFormValue(value: any, force?: boolean): Promise<void> {
        const boolVal = BrowserUtil.isBooleanTrue(value);
        await super.setFormValue(boolVal, force);
    }

}