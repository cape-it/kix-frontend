/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* tslint:disable */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { Article } from '../../frontend-applications/agent-portal/modules/ticket/model/Article';
import { ArticleLabelProvider } from '../../frontend-applications/agent-portal/modules/ticket/webapp/core/ArticleLabelProvider';
import { ArticlePlaceholderHandler } from '../../frontend-applications/agent-portal/modules/ticket/webapp/core/ArticlePlaceholderHandler';
import { TicketPlaceholderHandler } from '../../frontend-applications/agent-portal/modules/ticket/webapp/core/TicketPlaceholderHandler';
import { LabelService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/LabelService';
import { ArticleProperty } from '../../frontend-applications/agent-portal/modules/ticket/model/ArticleProperty';
import { DateTimeUtil } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/DateTimeUtil';
import { KIXObjectProperty } from '../../frontend-applications/agent-portal/model/kix/KIXObjectProperty';
import { Ticket } from '../../frontend-applications/agent-portal/modules/ticket/model/Ticket';
import { ContextService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/ContextService';
import { ContextDescriptor } from '../../frontend-applications/agent-portal/model/ContextDescriptor';
import { Context } from '../../frontend-applications/agent-portal/model/Context';
import { TranslationService } from '../../frontend-applications/agent-portal/modules/translation/webapp/core/TranslationService';
import { EditTicketDialogContext, TicketService } from '../../frontend-applications/agent-portal/modules/ticket/webapp/core';
import { InlineContent } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/InlineContent';
import { SysConfigOption } from '../../frontend-applications/agent-portal/modules/sysconfig/model/SysConfigOption';
import { KIXObjectService } from '../../frontend-applications/agent-portal/modules/base-components/webapp/core/KIXObjectService';
import { KIXObjectType } from '../../frontend-applications/agent-portal/model/kix/KIXObjectType';
import { DynamicFieldValue } from '../../frontend-applications/agent-portal/modules/dynamic-fields/model/DynamicFieldValue';
import { DynamicField } from '../../frontend-applications/agent-portal/modules/dynamic-fields/model/DynamicField';
import { DynamicFieldTypes } from '../../frontend-applications/agent-portal/modules/dynamic-fields/model/DynamicFieldTypes';

chai.use(chaiAsPromised);
const expect = chai.expect;

describe('Placeholder replacement for article', () => {

    let article: Article;
    let ticket: Ticket;
    let articlePlaceholderHandler: ArticlePlaceholderHandler = new ArticlePlaceholderHandler();
    let ticketPlaceholderHandler: TicketPlaceholderHandler = new TicketPlaceholderHandler();
    let orgPrepareFunction;
    let orgLoadFunction;
    before(() => {
        LabelService.getInstance()['objectLabelProvider'] = [];
        LabelService.getInstance()['propertiesLabelProvider'].clear();
        article = someTestFunctions.prepareArticle();

        const articleLabelProvider = new ArticleLabelProvider();
        articleLabelProvider.getDisplayText = someTestFunctions.changedGetDisplayTextMethod;
        LabelService.getInstance().registerLabelProvider(articleLabelProvider);
        (TranslationService.getInstance() as any).translations = {};

        orgPrepareFunction = TicketService.getInstance().getPreparedArticleBodyContent;
        TicketService.getInstance().getPreparedArticleBodyContent = (article: Article): Promise<string> => {
            return new Promise((resolve) => {
                resolve('line1<br />\nline2<br />\nline3<br />\nline4<br />\nline5<br />\nline6<br />\n\n\nline7<br />\nline8<br />');
            });
        }
        orgLoadFunction = KIXObjectService.loadObjects;
        KIXObjectService.loadObjects = (
            objectType: KIXObjectType | string, objectIds?: Array<number | string>,
            loadingOptions?,
            objectLoadingOptions?, silent: boolean = false,
            cache: boolean = true, forceIds?: boolean, collectionId?: string
        ) => {
            if (objectType === KIXObjectType.SYS_CONFIG_OPTION) {
                return new Promise((resolve) => {
                    const option = new SysConfigOption();
                    option.Value = 5;
                    resolve([option as any]);
                });
            }
            return orgLoadFunction(
                objectType, objectIds, loadingOptions, objectLoadingOptions, silent,
                cache, forceIds, collectionId
            );
        }
    });

    after(async () => {
        (TranslationService.getInstance() as any).translations = null;
        LabelService.getInstance()['objectLabelProvider'] = [];
        LabelService.getInstance()['propertiesLabelProvider'].clear();
        TicketService.getInstance().getPreparedArticleBodyContent = orgPrepareFunction;
        KIXObjectService.loadObjects = orgLoadFunction;
        await ContextService.getInstance().removeContext(EditTicketDialogContext.CONTEXT_ID);
    });

    describe('Replace simple article attribute placeholder.', async () => {

        it('Should replace ArticleID placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.ARTICLE_ID}>`, article);
            expect(text).equal(article.ArticleID.toString());

            const simple_text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_ID>`, article);
            expect(simple_text, 'simple "ID" should also return article ID').equal(article.ArticleID.toString());
        });

        it('Should replace article TicketID placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.TICKET_ID}>`, article);
            expect(text).equal(article.TicketID.toString());
        });

        it('Should replace article Subject placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.SUBJECT}>`, article);
            expect(text).equal(article.Subject);
        });

        it('Should replace article Subject placeholder - use only first 5 characters', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.SUBJECT}_5>`, article);
            expect(text).equal(article.Subject.slice(0, 4)); // index 0 to 4 = 5 characters
        });

        it('Should replace article Body placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BODY}>`, article);
            expect(text).equal(article.Body);
        });

        it('Should replace article Body placeholder - use only first 5 characters', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BODY}_5>`, article);
            expect(text).equal(article.Body.slice(0, 4));
        });

        // it('Should replace article Body richtext placeholder with line limit by config', async () => {
        //     const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BODY_RICHTEXT}>`, article);
        //     expect(text).equal("line1<br />\nline2<br />\nline3<br />\nline4<br />\nline5<br />\n[...]");
        // });

        // it('Should replace article Body richtext placeholder with line limit', async () => {
        //     const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BODY_RICHTEXT}_3>`, article);
        //     expect(text).equal("line1<br />\nline2<br />\nline3<br />\n[...]");
        // });

        // it('Should replace article Body richtext placeholder unlimited', async () => {
        //     const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BODY_RICHTEXT}_0>`, article);
        //     expect(text).equal("line1<br />\nline2<br />\nline3<br />\nline4<br />\nline5<br />\nline6<br />\n\n\nline7<br />\nline8<br />");
        // });

        it('Should replace article From placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.FROM}>`, article);
            expect(text).equal(article.From);
        });

        it('Should replace article From realname placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.FROM_REALNAME}>`, article);
            expect(text).equal(article.FromRealname);
        });

        it('Should replace article To placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.TO}>`, article);
            expect(text).equal(article.To);
        });

        it('Should replace article To realname placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.TO_REALNAME}>`, article);
            expect(text).equal(article.ToRealname);
        });

        it('Should replace article CC placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.CC}>`, article);
            expect(text).equal(article.Cc);
        });

        it('Should replace article Bcc placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.BCC}>`, article);
            expect(text).equal(article.Bcc); // .replace('<', '&lt;').replace('>', '&gt;'));
        });

        it('Should replace article IncomingTime placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.INCOMING_TIME}>`, article);
            const incomingTime = DateTimeUtil.calculateTimeInterval(Number(article.IncomingTime));
            expect(text).equal(incomingTime);
        });

        it('Should replace article CreatedBy placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.CREATED_BY}>`, article);
            expect(text).equal(`${ArticleProperty.CREATED_BY}_Name`);
        });

        it('Should replace article ChangedBy placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${ArticleProperty.CHANGED_BY}>`, article);
            expect(text).equal(`${ArticleProperty.CHANGED_BY}_Name`);
        });
    });

    describe('Replace complex article attribute placeholder (translatable).', async () => {

        it('Should replace article create time placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${KIXObjectProperty.CREATE_TIME}>`, article);
            const date = await DateTimeUtil.getLocalDateTimeString(article.CreateTime, 'en');
            expect(text).equal(date);

            const germanText = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${KIXObjectProperty.CREATE_TIME}>`, article, 'de');
            const germanDate = await DateTimeUtil.getLocalDateTimeString(article.CreateTime, 'de');
            expect(germanText).equal(germanDate);
        });

        it('Should replace article change time placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${KIXObjectProperty.CHANGE_TIME}>`, article);
            const date = await DateTimeUtil.getLocalDateTimeString(article.ChangeTime, 'en');
            expect(text).equal(date);

            const germanText = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_${KIXObjectProperty.CHANGE_TIME}>`, article, 'de');
            const germanDate = await DateTimeUtil.getLocalDateTimeString(article.ChangeTime, 'de');
            expect(germanText).equal(germanDate);
        });
    });

    describe('Replace dynamic field article attribute placeholder.', async () => {

    });

    describe('Replace unknown or emtpy article attribute placeholder with empty string.', async () => {

        it('Should replace unknown article attribute placeholder', async () => {
            const text = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_UnknownAttribute>`, article);
            expect(text).exist;
            expect(text).equal('');
        });

        it('Should replace empty article attribute placeholder', async () => {
            const empty_1 = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_>`, article);
            expect(empty_1).exist;
            expect(empty_1).equal('');

            const empty_2 = await articlePlaceholderHandler.replace(`<KIX_ARTICLE>`, article);
            expect(empty_2).exist;
            expect(empty_2).equal('');
        });
    });

    describe('Replace with right article placeholder.', async () => {
        let orgFunction;
        before(() => {
            ticket = someTestFunctions.prepareTicket();

            const newArticleContext = new newArticlePlaceholderDialogContext();
            newArticleContext.setAdditionalInformation(ArticleProperty.REFERENCED_ARTICLE_ID, ticket.Articles[5].ArticleID);
            orgFunction = ContextService.getInstance().getActiveContext;
            ContextService.getInstance().getActiveContext = <T = Context>(): T => {
                return newArticleContext as any;
            }
        });

        after(() => {
            ContextService.getInstance().getActiveContext = orgFunction;
        })

        it('Should replace article subject and body placeholder for first article', async () => {
            const subjectText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_Subject>`, ticket);
            expect(subjectText).exist;
            expect(subjectText).equal('first article');
            const bodyText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_Body>`, ticket);
            expect(bodyText).exist;
            expect(bodyText).equal('This is the first article');
        });

        it('Should replace article subject and body placeholder for last article', async () => {
            const subjectText = await ticketPlaceholderHandler.replace(`<KIX_LAST_Subject>`, ticket);
            expect(subjectText).exist;
            expect(subjectText).equal('last article');
            const bodyText = await ticketPlaceholderHandler.replace(`<KIX_LAST_Body>`, ticket);
            expect(bodyText).exist;
            expect(bodyText).equal('This is the last article');
        });

        it('Should replace article subject and body placeholder for last agent article', async () => {
            const subjectText = await ticketPlaceholderHandler.replace(`<KIX_AGENT_Subject>`, ticket);
            expect(subjectText).exist;
            expect(subjectText).equal('last agent article');
            const bodyText = await ticketPlaceholderHandler.replace(`<KIX_AGENT_Body>`, ticket);
            expect(bodyText).exist;
            expect(bodyText).equal('This is the last agent article');
        });

        it('Should replace article subject and body placeholder for last customer article', async () => {
            const subjectText = await ticketPlaceholderHandler.replace(`<KIX_CUSTOMER_Subject>`, ticket);
            expect(subjectText).exist;
            expect(subjectText).equal('last customer article');
            const bodyText = await ticketPlaceholderHandler.replace(`<KIX_CUSTOMER_Body>`, ticket);
            expect(bodyText).exist;
            expect(bodyText).equal('This is the last customer article');
        });

        it('Should replace article subject and body placeholder for referenced article', async () => {
            const subjectText = await ticketPlaceholderHandler.replace(`<KIX_ARTICLE_Subject>`, ticket);
            expect(subjectText).exist;
            expect(subjectText).equal(ticket.Articles[5].Subject);
            const bodyText = await ticketPlaceholderHandler.replace(`<KIX_ARTICLE_Body>`, ticket);
            expect(bodyText).exist;
            expect(bodyText).equal(ticket.Articles[5].Body);
        });

        describe('Replace with dynamic field article placeholder.', async () => {

            let orgContextFunction, orgServiceFunction;
            before(() => {
                const newArticleContext = new newArticlePlaceholderDialogContext();
                newArticleContext.setAdditionalInformation(ArticleProperty.REFERENCED_ARTICLE_ID, ticket.Articles[5].ArticleID);
                orgContextFunction = ContextService.getInstance().getActiveContext;
                ContextService.getInstance().getActiveContext = <T = Context>(): T => {
                    return newArticleContext as any;
                }

                orgServiceFunction = KIXObjectService.loadDynamicField;
                KIXObjectService.loadDynamicField = (dfName: string): Promise<DynamicField> => {
                    let dynamicField: DynamicField;
                    if (dfName) {
                        dynamicField = new DynamicField({
                            Name: dfName,
                            FieldType: DynamicFieldTypes.TEXT,
                            ValidID: 1,
                            Config: {
                                ItemSeparator: ','
                            }
                        } as DynamicField);
                    }
                    return new Promise((resolve, reject) => {
                        resolve(dynamicField);
                        reject();
                    });
                }
            });

            after(() => {
                KIXObjectService.loadDynamicField = orgServiceFunction;
                ContextService.getInstance().getActiveContext = orgContextFunction;
            });

            // it('Should replace article DF value placeholder for referenced article', async () => {
            //     const dfText = await ticketPlaceholderHandler.replace(`<KIX_ARTICLE_DynamicField_ArticleDFPlaceholder>`, ticket);
            //     expect(dfText).exist;
            //     expect(dfText).equal(ticket.Articles[5].DynamicFields[0].DisplayValue);
            // });

            it('Should replace article DF value placeholder for first article', async () => {
                const dfText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_DynamicField_ArticleDFPlaceholder>`, ticket);
                expect(dfText).exist;
                expect(dfText).equal('DF: first article');
            });

            it('Should replace article DF value placeholder for last article', async () => {
                const dfText = await ticketPlaceholderHandler.replace(`<KIX_LAST_DynamicField_ArticleDFPlaceholder>`, ticket);
                expect(dfText).exist;
                expect(dfText).equal('DF: last article');
            });

            it('Should replace article DF value placeholder for last agent article', async () => {
                const dfText = await ticketPlaceholderHandler.replace(`<KIX_AGENT_DynamicField_ArticleDFPlaceholder>`, ticket);
                expect(dfText).exist;
                expect(dfText).equal('DF: last agent article');
            });

            it('Should replace article DF value placeholder for last customer article', async () => {
                const dfText = await ticketPlaceholderHandler.replace(`<KIX_CUSTOMER_DynamicField_ArticleDFPlaceholder>`, ticket);
                expect(dfText).exist;
                expect(dfText).equal('DF: last customer article');
            });
        });
    });

    //     describe('Replace limited body richtext article placeholder.', async () => {
    //         before(() => {
    //             TicketService.getInstance().getPreparedArticleBodyContent = (article: Article): Promise<string> => {
    //                 return new Promise((resolve) => {
    //                     resolve(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    //                             <td>
    //                                 <div>Test2</div>
    //                             </td>
    //                         </tr>
    //                     </table>
    //                 </p>
    //                 <div>Test3</div>
    //             </div>
    //         </div>
    //     </body>
    // </html>`);
    //                 });
    //             }
    //         });

    //         it('Should replace article richtext body placeholder (check if all opened tags are closed - correctly (8))', async () => {
    //             const subjectText = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_BodyRichtext_8>`, article);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace article richtext body placeholder (check if all opened tags are closed - correctly (10))', async () => {
    //             const subjectText = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_BodyRichtext_10>`, article);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    //                             <td>
    //                                 <div>Test2</div>
    // </td>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace first article richtext body placeholder (check if all opened tags are closed - correctly (8))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_BodyRichtext_8>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace first article richtext body placeholder (check if all opened tags are closed - correctly (10))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_BodyRichtext_10>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    //                             <td>
    //                                 <div>Test2</div>
    // </td>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace last article richtext body placeholder (check if all opened tags are closed - correctly (8))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_LAST_BodyRichtext_8>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace last article richtext body placeholder (check if all opened tags are closed - correctly (10))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_LAST_BodyRichtext_10>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<html>
    //     <body>
    //         <div>
    //             <div>Test</div>
    //             <div>
    //                 <p>
    //                     <table>
    //                         <tr>
    //                             <td>
    //                                 <div>Test2</div>
    // </td>
    // </tr>
    // </table>
    // </p>
    // </div>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });
    //     });

    //     describe('Replace limited body richtext article placeholder (special tags).', async () => {
    //         before(() => {
    //             TicketService.getInstance().getPreparedArticleBodyContent = (article: Article): Promise<string> => {
    //                 return new Promise((resolve) => {
    //                     resolve(`<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    // <html>
    //     <head>
    //         <link type="text/css">
    //         <script scr="some.source"></script>
    //     </head>
    //     <body>
    //         <div class="someClass">
    //             <!--
    //             <meta>
    //             <br>
    //             </br>
    //             <span
    //                 class="someClass"
    //             >
    //                 <div>
    //                     <div>`);
    //                 });
    //             }
    //         });

    //         it('Should replace article richtext body placeholder (check if multiline tag is closed and some special tags are ingored (not closed))', async () => {
    //             const subjectText = await articlePlaceholderHandler.replace(`<KIX_ARTICLE_BodyRichtext_16>`, article);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    // <html>
    //     <head>
    //         <link type="text/css">
    //         <script scr="some.source"></script>
    //     </head>
    //     <body>
    //         <div class="someClass">
    //             <!--
    //             <meta>
    //             <br>
    //             </br>
    //             <span
    //                 class="someClass"
    //             >
    //                 <div>
    // </div>
    // </span>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });


    //         it('Should replace first article richtext body placeholder (check if multiline tag is closed and some special tags are ingored (not closed))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_FIRST_BodyRichtext_16>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    // <html>
    //     <head>
    //         <link type="text/css">
    //         <script scr="some.source"></script>
    //     </head>
    //     <body>
    //         <div class="someClass">
    //             <!--
    //             <meta>
    //             <br>
    //             </br>
    //             <span
    //                 class="someClass"
    //             >
    //                 <div>
    // </div>
    // </span>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //         it('Should replace last article richtext body placeholder (check if multiline tag is closed and some special tags are ingored (not closed))', async () => {
    //             const subjectText = await ticketPlaceholderHandler.replace(`<KIX_LAST_BodyRichtext_16>`, ticket);
    //             expect(subjectText).exist;
    //             expect(subjectText).equal(`<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    // <html>
    //     <head>
    //         <link type="text/css">
    //         <script scr="some.source"></script>
    //     </head>
    //     <body>
    //         <div class="someClass">
    //             <!--
    //             <meta>
    //             <br>
    //             </br>
    //             <span
    //                 class="someClass"
    //             >
    //                 <div>
    // </div>
    // </span>
    // </div>
    // </body>
    // </html>
    // [...]`);
    //         });

    //     });
});

class newArticlePlaceholderDialogContext extends Context {

    public static CONTEXT_ID: string = 'new-test-article-placeholder-dialog-context';

    public constructor(
        descriptor: ContextDescriptor = null,
        objectId: string | number = null,
        configuration = null
    ) {
        super(descriptor, objectId, configuration);
    }
}

class someTestFunctions {
    public static async changedGetDisplayTextMethod(article: Article, property: string): Promise<string> {
        let displayValue = article[property];
        switch (property) {
            case ArticleProperty.CHANGED_BY:
            case ArticleProperty.CREATED_BY:
                displayValue = `${property}_Name`;
                break;
            case ArticleProperty.INCOMING_TIME:
                displayValue = DateTimeUtil.calculateTimeInterval(Number(displayValue));
                break;
            default:
        }
        return typeof displayValue !== 'undefined' && displayValue !== null ? displayValue.toString() : null;
    }

    public static prepareArticle(): Article {
        const article = new Article();

        article.ArticleID = 1;
        article.TicketID = 1;
        article.From = 'from somewhere <from@somewhere.com>';
        article.FromRealname = 'from somewhere';
        article.To = 'to anywhere <to@anywhere.com>,to2@anywhere.com';
        article.ToRealname = 'to anywhere, to2@anywhere.com';
        article.Cc = 'cc <cc@anywhere.com>,cc2 <cc@anywhere.com>';
        article.Bcc = 'bcc <bcc@anywhere.com>,bcc2 <bcc2@anywhere.com>';
        article.Subject = 'Test article';
        article.Body = 'this is a test text';
        article.ContentType = 'text/html;charset=utf-8';
        article.CreateTime = '2019-05-30 08:45:30';
        article.CreatedBy = 1;
        article.ChangeTime = '2019-06-05 10:45:30';
        article.ChangedBy = 2;
        article.IncomingTime = 456789;
        article.SenderTypeID = 1;
        article.SenderType = 'agent';
        article.ChannelID = 1;
        article.Channel = 'note';
        article.Attachments = [];

        return article;
    }

    public static prepareTicket(): Ticket {
        const ticket = new Ticket();
        ticket.TicketID = 1;

        const firstArticle = new Article();
        firstArticle.ArticleID = 1;
        firstArticle.Subject = 'first article';
        firstArticle.Body = 'This is the first article';
        firstArticle.ChannelID = 1;
        firstArticle.Channel = 'note';
        firstArticle.SenderTypeID = 2;
        firstArticle.SenderType = 'system';
        firstArticle.DynamicFields = [
            new DynamicFieldValue(
                {
                    ID: 1, Name: 'ArticleDFPlaceholder', Label: 'ArticleDFPlaceholder',
                    Value: ['DF: first article'], DisplayValue: 'DF: first article'
                } as DynamicFieldValue
            )
        ];
        firstArticle.Attachments = [];

        const lastArticle = new Article();
        lastArticle.ArticleID = 10;
        lastArticle.Subject = 'last article';
        lastArticle.Body = 'This is the last article';
        lastArticle.ChannelID = 1;
        lastArticle.Channel = 'note';
        lastArticle.SenderTypeID = 2;
        lastArticle.SenderType = 'system';
        lastArticle.DynamicFields = [
            new DynamicFieldValue(
                {
                    ID: 1, Name: 'ArticleDFPlaceholder', Label: 'ArticleDFPlaceholder',
                    Value: ['DF: last article'], DisplayValue: 'DF: last article'
                } as DynamicFieldValue
            )
        ];
        lastArticle.Attachments = [];

        const agentArticle = new Article();
        agentArticle.ArticleID = 3;
        agentArticle.Subject = 'agent article';
        agentArticle.Body = 'This is a agent article';
        agentArticle.SenderTypeID = 1;
        agentArticle.SenderType = 'agent';
        agentArticle.ChannelID = 1;
        agentArticle.Channel = 'note';
        agentArticle.Attachments = [];

        const agentArticle2 = new Article();
        agentArticle2.ArticleID = 5;
        agentArticle2.Subject = 'agent article 2';
        agentArticle2.Body = 'This is a agent article 2';
        agentArticle2.SenderTypeID = 1;
        agentArticle2.SenderType = 'agent';
        agentArticle2.ChannelID = 1;
        agentArticle2.Channel = 'note';
        agentArticle2.DynamicFields = [
            new DynamicFieldValue(
                {
                    ID: 1, Name: 'ArticleDFPlaceholder', Label: 'ArticleDFPlaceholder',
                    Value: ['DF: second agent article'], DisplayValue: 'DF: second agent article'
                } as DynamicFieldValue
            )
        ];
        agentArticle2.Attachments = [];

        const agentArticle3 = new Article();
        agentArticle3.ArticleID = 7;
        agentArticle3.Subject = 'agent article 3';
        agentArticle3.Body = 'This is a agent article 3';
        agentArticle3.SenderTypeID = 1;
        agentArticle3.SenderType = 'agent';
        agentArticle3.ChannelID = 1;
        agentArticle3.Channel = 'note';
        agentArticle3.Attachments = [];

        const lastAgentArticle = new Article();
        lastAgentArticle.ArticleID = 9;
        lastAgentArticle.Subject = 'last agent article';
        lastAgentArticle.Body = 'This is the last agent article';
        lastAgentArticle.SenderTypeID = 1;
        lastAgentArticle.SenderType = 'agent';
        lastAgentArticle.ChannelID = 1;
        lastAgentArticle.Channel = 'note';
        lastAgentArticle.DynamicFields = [
            new DynamicFieldValue(
                {
                    ID: 1, Name: 'ArticleDFPlaceholder', Label: 'ArticleDFPlaceholder',
                    Value: ['DF: last agent article'], DisplayValue: 'DF: last agent article'
                } as DynamicFieldValue
            )
        ];
        lastAgentArticle.Attachments = [];

        const customerArticle = new Article();
        customerArticle.ArticleID = 2;
        customerArticle.Subject = 'customer article';
        customerArticle.Body = 'This is a customer article';
        customerArticle.SenderTypeID = 2;
        customerArticle.SenderType = 'external';
        customerArticle.ChannelID = 1;
        customerArticle.Channel = 'note';
        customerArticle.Attachments = [];

        const customerArticle2 = new Article();
        customerArticle2.ArticleID = 4;
        customerArticle2.Subject = 'customer article 2';
        customerArticle2.Body = 'This is a customer article 2';
        customerArticle2.SenderTypeID = 2;
        customerArticle2.SenderType = 'external';
        customerArticle2.ChannelID = 1;
        customerArticle2.Channel = 'note';
        customerArticle2.Attachments = [];

        const customerArticle3 = new Article();
        customerArticle3.ArticleID = 6;
        customerArticle3.Subject = 'customer article 3';
        customerArticle3.Body = 'This is a customer article 3';
        customerArticle3.SenderTypeID = 2;
        customerArticle3.SenderType = 'external';
        customerArticle3.ChannelID = 1;
        customerArticle3.Channel = 'note';
        customerArticle3.Attachments = [];

        const lastCustomerArticle = new Article();
        lastCustomerArticle.ArticleID = 8;
        lastCustomerArticle.Subject = 'last customer article';
        lastCustomerArticle.Body = 'This is the last customer article';
        lastCustomerArticle.SenderTypeID = 2;
        lastCustomerArticle.SenderType = 'external';
        lastCustomerArticle.ChannelID = 1;
        lastCustomerArticle.Channel = 'note';
        lastCustomerArticle.DynamicFields = [
            new DynamicFieldValue(
                {
                    ID: 1, Name: 'ArticleDFPlaceholder', Label: 'ArticleDFPlaceholder',
                    Value: ['DF: last customer article'], DisplayValue: 'DF: last customer article'
                } as DynamicFieldValue
            )
        ];
        lastCustomerArticle.Attachments = [];

        ticket.Articles = [
            customerArticle,
            customerArticle2,
            customerArticle3,
            lastCustomerArticle,
            agentArticle,
            agentArticle2,
            agentArticle3,
            lastAgentArticle,
            firstArticle,
            lastArticle
        ];

        return ticket;
    }
}
