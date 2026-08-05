/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { ContextService } from '../../../../../base-components/webapp/core/ContextService';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { BooleanFormValue } from '../../../../../object-forms/model/FormValues/BooleanFormValue';
import { TranslationService } from '../../../../../translation/webapp/core/TranslationService';
import { Article } from '../../../../model/Article';
import { ArticleLoadingOptions } from '../../../../model/ArticleLoadingOptions';
import { ArticleProperty } from '../../../../model/ArticleProperty';
import addrparser from 'address-rfc2822';
import { TicketProperty } from '../../../../model/TicketProperty';
import { FormContext } from '../../../../../../model/configuration/FormContext';
import { FormValueProperty } from '../../../../../object-forms/model/FormValueProperty';
import { Channel } from '../../../../model/Channel';

export class EncryptIfPossibleFormValue extends BooleanFormValue {

    objectBindingIds: string[] = [];

    private relevantArticleEmailProperties: string[] = [
        ArticleProperty.TO,
        ArticleProperty.CC,
        ArticleProperty.BCC
    ];

    public async initFormValue(): Promise<void> {
        await super.initFormValue();

        if (!this.hint) {
            this.hint = await TranslationService.translate('Translatable#Helptext_Tickets_TicketCreate_EncryptIfPossible');
        }

        // TODO: needed?
        const article = await this.getReferencedArticle();
        if (article) {
            this.value = Boolean(article?.SMIMEEncrypted);
        }

        const channelFV = this.objectValueMapper.findFormValue(ArticleProperty.CHANNEL_ID);
        if (channelFV?.enabled) {
            this.handleEnable(channelFV.value, true);
        }
    }

    public async postInitFormValue(): Promise<void> {
        const articleUpdateID = this.context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
        if (!articleUpdateID) {
            this.objectBindingIds.push(
                this.object?.addBinding(ArticleProperty.CHANNEL_ID, async (value: number) => {
                    this.handleEnable(value);
                })
            );

            this.relevantArticleEmailProperties.forEach((p) => {
                this.objectBindingIds.push(
                    this.object?.addBinding(p, async (value: any) => {
                        this.handleEnable();
                    })
                );
            });
            if (this.objectValueMapper.formContext === FormContext.NEW) {
                this.objectBindingIds.push(
                    this.object?.ticket?.addBinding(TicketProperty.CONTACT_ID, async (value: any) => {
                        this.handleEnable();
                    })
                );
            };
        }
    }

    public destroy(): void {
        if (this.objectBindingIds?.length) {
            this.objectValueMapper.object.removeBindings(this.objectBindingIds);
        }
        super.destroy();
    }

    private async handleEnable(channelId?: number, byInit?: boolean): Promise<void> {
        if (!channelId) {
            const channelFV = this.objectValueMapper.findFormValue(ArticleProperty.CHANNEL_ID);
            if (channelFV) {
                channelId = channelFV.enabled ? channelFV.value : null;
            } else {
                channelId = Number(this.object?.ChannelID);
            }
        }


        // only for mail and not on article edit
        const articleUpdateID = this.context?.getAdditionalInformation('ARTICLE_UPDATE_ID');
        if (
            this.objectValueMapper.objectFormHandler.configurationMode ||
            (!articleUpdateID && channelId === 2)
        ) {
            if (this.objectValueMapper.objectFormHandler.configurationMode) {
                await super.enable();
            } else {
                await this.enable(byInit);
            }

            if (this.fieldId) {
                this.isConfigurable = true;
            }
        } else {
            await this.handleDisable(byInit);
        }
    }

    private async handleDisable(byInit?: boolean): Promise<void> {
        await this.disable(!byInit);
        this.setNewInitialState(FormValueProperty.VISIBLE, false);
        this.setNewInitialState(FormValueProperty.ENABLED, false);
        this.isConfigurable = false;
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

    public async enable(byInit?: boolean): Promise<void> {
        let recipientCount = 0;

        if (Number(this.object?.ChannelID) === 2) {
            this.relevantArticleEmailProperties.forEach((rp) => {
                if (this.object[rp]) {
                    const recipients = this.parseAddresses(this.object[rp]);
                    recipientCount += recipients.length;
                }
            });

            // in new context, check contact (used as To)
            if (
                this.objectValueMapper.formContext === FormContext.NEW && this.object.ticket?.ContactID
            ) {
                recipientCount++;
            }
        }

        if (recipientCount === 1) {
            if (!this.enabled) {
                super.enable();
                if (typeof this.value === 'undefined' || this.value === null) {
                    this.value = this.defaultValue;
                }
            }
        } else {
            this.handleDisable(byInit);
        }
    }

    private parseAddresses(value: string): string[] {
        let emailAddresses = [];
        try {
            emailAddresses = addrparser.parse(value);
        } catch (error) {
            // do nothing
        }
        return emailAddresses;
    }

}