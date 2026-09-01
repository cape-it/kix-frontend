/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FormContext } from '../../../../../model/configuration/FormContext';
import { Context } from '../../../../../model/Context';
import { IdService } from '../../../../../model/IdService';
import { Attachment } from '../../../../../model/kix/Attachment';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { AdditionalContextInformation } from '../../../../base-components/webapp/core/AdditionalContextInformation';
import { ApplicationEvent } from '../../../../base-components/webapp/core/ApplicationEvent';
import { BrowserCacheService } from '../../../../base-components/webapp/core/CacheService';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { PlaceholderService } from '../../../../base-components/webapp/core/PlaceholderService';
import { FileService } from '../../../../file/webapp/core/FileService';
import { ObjectFormValue } from '../../../../object-forms/model/FormValues/ObjectFormValue';
import { ObjectFormValueMapper } from '../../../../object-forms/model/ObjectFormValueMapper';
import { ObjectCommitHandler } from '../../../../object-forms/webapp/core/ObjectCommitHandler';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { Article } from '../../../model/Article';
import { ArticleLoadingOptions } from '../../../model/ArticleLoadingOptions';
import { ArticleProperty } from '../../../model/ArticleProperty';
import { Channel } from '../../../model/Channel';
import { Queue } from '../../../model/Queue';
import { Ticket } from '../../../model/Ticket';
import { QueueSignatureConfiguration } from '../../../model/TicketModuleConfiguration';
import { TicketProperty } from '../../../model/TicketProperty';
import { TicketService } from '../TicketService';

export class TicketObjectCommitHandler extends ObjectCommitHandler<Ticket> {

    public constructor(protected objectValueMapper: ObjectFormValueMapper) {
        super(objectValueMapper, KIXObjectType.TICKET);
    }

    public async prepareObject(
        ticket: Ticket, objectValueMapper?: ObjectFormValueMapper, forCommit: boolean = true, forStorage?: boolean
    ): Promise<Ticket> {
        const newTicket = await super.prepareObject(ticket, objectValueMapper, forCommit);

        if (!newTicket.PendingTime) {
            delete newTicket.PendingTime;
        }

        await this.prepareArticles(newTicket, forCommit, ticket.QueueID, forStorage);
        await this.prepareTitle(newTicket);
        this.prepareTicket(newTicket);
        this.prepareSpecificAttributes(newTicket);

        return newTicket;
    }

    protected removeDisabledProperties(newObject: KIXObject, formValues?: ObjectFormValue<any>[]): void {
        super.removeDisabledProperties(newObject, formValues);

        if (Array.isArray(formValues)) {
            for (const k in TicketProperty) {
                if (TicketProperty[k]) {
                    const property = TicketProperty[k];
                    if (property === TicketProperty.TICKET_ID) {
                        continue;
                    }

                    const formValue = this.objectValueMapper?.findFormValue(property);
                    if (!formValue?.enabled) {
                        delete newObject[property];
                    }
                }
            }
        }
    }

    private async prepareArticles(
        ticket: Ticket, forCommit: boolean, orgTicketQueueID: number, forStorage?: boolean
    ): Promise<void> {
        if (ticket.Articles?.length) {
            ticket.Articles = ticket.Articles.filter((a) => a.ChannelID);

            const articleFormValue = this.objectValueMapper?.findFormValue(TicketProperty.ARTICLES);
            const channelFormValues = articleFormValue?.formValues?.filter(
                (fv) => fv.property === ArticleProperty.CHANNEL_ID && fv.enabled
            );

            if (channelFormValues?.length) {
                /**
                 * Here starts the error for the attachments
                 * not being in the commitment for the other browser
                 */
                for (const article of ticket.Articles) {
                    await this.prepareArticle(ticket, article, forCommit, orgTicketQueueID, forStorage);
                }
            } else {
                delete ticket.Articles;
            }
        }

        if (!ticket.Articles?.length) {
            delete ticket.Articles;
        }
    }

    public async prepareArticle(
        ticket: Ticket, article: Article, forCommit: boolean, orgTicketQueueID: number, forStorage?: boolean
    ): Promise<void> {
        this.deleteArticleProperties(article, forCommit);
        this.deleteCommonProperties(article, true);

        this.prepareDynamicFields(article, forCommit);

        if (forCommit) {
            if (article.Attachments?.length) {
                article.Attachments = await this.prepareAttachments(article.Attachments);
            }

            const ticketOrQueueId = ticket.QueueID || orgTicketQueueID;
            article.Body = await this.addQueueSignature(ticket, ticketOrQueueId, article.Body, article.ChannelID);

            await this.prepareReferencedArticle(article, ticket);
        } else {
            article.Attachments = null;
            if (!forStorage) {
                article.Body = article.Body?.replace(/<(?:"[^"]*"['"]*|'[^']*'['"]*|[^'">])+>/g, '');
            }
        }

        this.prepareRecipients(article);
    }

    private deleteArticleProperties(article: Article, forCommit: boolean): void {
        const context = ContextService.getInstance().getActiveContext();
        const isNewArticleContext = context?.getAdditionalInformation('NEW_ARTICLE');
        const referencedArticleId = context?.getAdditionalInformation(ArticleProperty.REFERENCED_ARTICLE_ID);
        if (isNewArticleContext && referencedArticleId === article.ArticleID && forCommit) {
            delete article.ArticleID;
        }
        delete article.ticket;
        delete article.ChangedBy;
        delete article.Comment;
        delete article.CreatedBy;
        delete article.Flags;
        delete article.Links;
        delete article.Plain;
        delete article.References;
        delete article.SenderType;
        delete article.SenderTypeID;
        if (isNewArticleContext) {
            delete article.IncomingTime;
        }
        delete article.bccList;
        delete article.bodyAttachment;
        delete article.ccList;
        delete article.senderType;
        delete article.toList;
        delete article.FromRealname;
        delete article.CcRealname;
        delete article.BccRealname;
        delete article.ToRealname;
        delete article.ValidID;
        delete article.smimeDecrypted;
        delete article.smimeVerified;
        delete article.SMIMEEncrypted;
        delete article.SMIMEEncryptedError;
        delete article.SMIMESigned;
        delete article.SMIMESignedError;
    }

    private async prepareReferencedArticle(article: Article, ticket: Ticket): Promise<void> {
        const context = ContextService.getInstance().getActiveContext();
        const referencedArticleId = context?.getAdditionalInformation(
            ArticleProperty.REFERENCED_ARTICLE_ID
        );
        if (referencedArticleId) {
            const referencedArticle = await this.loadReferencedArticle(
                ticket.TicketID, referencedArticleId
            );
            if (referencedArticle) {
                article.InReplyTo = referencedArticle.MessageID?.toString();
                article.References = `${referencedArticle.References} ${referencedArticle.MessageID}`;
            }
        }
    }

    private prepareRecipients(article: Article): void {
        if (Array.isArray(article.From)) {
            article.From = article.From.join(',');
        }
        if (Array.isArray(article.Cc)) {
            article.Cc = article.Cc.join(',');
        }
        if (Array.isArray(article.Bcc)) {
            article.Bcc = article.Bcc.join(',');
        }
    }

    public async addQueueSignature(ticket: Ticket, queueId: number, body: string, channelId: number): Promise<string> {
        queueId = ticket.QueueID || queueId;

        if (channelId && queueId) {
            const channels = await KIXObjectService.loadObjects<Channel>(
                KIXObjectType.CHANNEL, [channelId], null, null, true
            ).catch(() => []);
            if (channels && channels[0] && channels[0].Name === 'email') {
                const addQueueSignature = await this.getAddQueueSignature(ticket);

                if (addQueueSignature) {
                    const queues = await KIXObjectService.loadObjects<Queue>(
                        KIXObjectType.QUEUE, [queueId], null, null, true
                    );
                    const queue = queues && !!queues.length ? queues[0] : null;
                    if (queue && queue.Signature) {
                        const signature =
                            await PlaceholderService.getInstance().replacePlaceholders(
                                queue.Signature,
                                queueId ? undefined : ticket
                            );
                        body += `\n\n${signature}`;
                    }
                }
            }
        }
        return body;
    }

    private async getAddQueueSignature(ticket: Ticket): Promise<boolean> {
        const config = await TicketService.getTicketModuleConfiguration().catch(() => null);

        let addQueueSignature = true;
        if (typeof config?.addQueueSignature === 'boolean') {
            addQueueSignature = config?.addQueueSignature;
        } else {
            const queueSignatureConfig = config.addQueueSignature as QueueSignatureConfiguration;
            addQueueSignature = queueSignatureConfig.addQueueSignature;
            if (queueSignatureConfig && queueSignatureConfig.newTicketOnly && ticket?.TicketID) {
                addQueueSignature = false;
            }
        }
        return addQueueSignature;
    }

    protected async prepareAttachments(files: Array<Attachment | File>): Promise<Attachment[]> {
        const attachments = [];

        let loadingHint = await TranslationService.translate('Translatable#Prepare Attachments (0/{0})', [files.length]);
        EventService.getInstance().publish(ApplicationEvent.APP_LOADING, {
            loading: true, hint: loadingHint
        });

        let index = 0;

        files = files.filter((f: any) => f.Disposition !== 'inline');
        for (let f of files) {

            index++;
            loadingHint = await TranslationService.translate(
                'Translatable#Prepare Attachments ({0}/{1})', [index, files.length]
            );
            EventService.getInstance().publish(ApplicationEvent.APP_LOADING, {
                loading: true, hint: loadingHint
            });

            if (f instanceof File) {
                const fileId = IdService.generateDateBasedId(f.name);
                const attachment = new Attachment();
                attachment.ContentType = f.type !== '' ? f.type : 'text/plain';
                attachment.Filename = f.name;
                attachment.downloadId = fileId;

                await FileService.uploadFile(f, fileId);
                f = attachment;
            }
            this.deleteCommonProperties(f, true);
            delete f.ValidID;
            delete f.DynamicFields;
            delete f.Comment;
            delete f.KIXObjectType;
            delete f.ID;

            attachments.push(f);
        }

        EventService.getInstance().publish(ApplicationEvent.APP_LOADING, {
            loading: false
        });
        return attachments;
    }

    protected async prepareTitle(ticket: Ticket): Promise<void> {
        if (!ticket.Title && this.objectValueMapper?.formContext === FormContext.NEW) {
            await super.prepareTitle(ticket);

            if (!ticket.Title) {
                ticket.Title = new Date().toLocaleDateString();
            }

            if (ticket.Articles?.length) {
                const article = ticket.Articles.find((a) => !a.ArticleID);
                ticket.Title = article?.Subject || ticket.Title;
            }
        }
    }

    private prepareTicket(ticket: Ticket): void {

        if (ticket.LockID === 2 && ticket.OwnerID === 1) {
            delete ticket.LockID;
        }

        delete ticket.ArchiveFlag;
        delete ticket.Changed;
        delete ticket.Comment;
        delete ticket.Contact;
        delete ticket.CreateTimeUnix;
        delete ticket.Created;
        delete ticket.History;
        delete ticket.Organisation;
        delete ticket.Owner;
        delete ticket.PendingTimeUnix;
        delete ticket.Priority;
        delete ticket.Queue;
        delete ticket.Responsible;
        delete ticket.State;
        delete ticket.StateType;
        delete ticket.TicketLock;
        delete ticket.Type;
        delete ticket.Unseen;
        delete ticket.Watchers;
        delete ticket.ValidID;
    }

    private prepareSpecificAttributes(ticket: Ticket): void {
        if ((ticket.ContactID as any) === '') {
            ticket.ContactID = null;
        }
        if (typeof ticket['TimeUnit'] !== undefined && ticket.Articles?.length) {
            if (!isNaN(Number(ticket['TimeUnit']))) {
                ticket.Articles[0]['TimeUnit'] = ticket['TimeUnit'];
            }
            delete ticket['TimeUnit'];
        }
    }

    public async commitObject(): Promise<string | number> {
        let sourceContext: Context;

        const id = await super.commitObject();

        const context = ContextService.getInstance().getActiveContext();
        const articleUpdateId = context?.getAdditionalInformation('ARTICLE_UPDATE_ID');

        const sourceContextInformation = context?.getAdditionalInformation(AdditionalContextInformation.SOURCE_CONTEXT);
        if (sourceContextInformation) {
            sourceContext = ContextService.getInstance().getContext(sourceContextInformation?.instanceId);
        }

        if (
            sourceContext
            && articleUpdateId
        ) {
            BrowserCacheService.getInstance().deleteKeys(KIXObjectType.ARTICLE);
            sourceContext.reloadObjectList(KIXObjectType.ARTICLE);
        }
        return id;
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
