/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ConfigurationService } from '../../../server/services/ConfigurationService';
import { LoggingService } from '../../../server/services/LoggingService';

export class HTMLUtil {

    // eslint-disable-next-line max-lines-per-function
    public static sanitizeContent(
        content: string, prepareLinkTargets?: boolean, prepareFigures?: boolean
    ): any {
        try {
            const { JSDOM } = require('jsdom');
            const jsDOMWindow = new JSDOM('').window;

            const createDOMPurify = require('dompurify');
            const DOMPurify = createDOMPurify(jsDOMWindow);
            const cleanHTML = DOMPurify.sanitize(
                content,
                {
                    // Controls categories of allowed elements
                    USE_PROFILES: { html: true },
                    // Glue elements like style, script or others to `document.body`
                    // and prevent unintuitive browser behavior in several edge-cases
                    FORCE_BODY: true,
                    // Change how e.g. comments containing risky HTML characters are treated
                    SAFE_FOR_XML: false,
                    // Return a TrustedHTML object instead of a string if possible
                    RETURN_TRUSTED_TYPE: true
                }
            );
            const htmlDOM = new JSDOM(cleanHTML).window;

            const aElements = htmlDOM.window.document.querySelectorAll('a');
            if (aElements) {
                aElements.forEach((a) => {
                    if (!a.target) {
                        a.target = '_blank';
                    } if (a.target !== '_blank') {
                        a.target = '_top';
                    }
                });
            }

            // Special treatment for character tags from CKEditor
            if (prepareFigures) {
                const figures = htmlDOM.window.document.querySelectorAll('figure');
                if (figures) {
                    figures.forEach((f) => {
                        const fwidth = f.style.width;
                        const fheight = f.style.height;
                        const imgs = f.getElementsByTagName('img');
                        for (const img of imgs) {
                            img.style.width = fwidth;
                            img.style.height = fheight || 'auto';
                            const ratio = img.style['aspect-ratio'].split('/');
                            img.width = ratio[0];
                            img.height = ratio[1];
                        }
                    });
                }
            }

            const returnData = {};
            // separating the style
            const styleElements = htmlDOM.window.document.querySelectorAll('style');
            if (styleElements) {
                const headers = [];
                styleElements.forEach((style) => {
                    headers.push(style.outerHTML);
                    // after separating the style, it is removed from the DOM element.
                    style.remove();
                });
                returnData['headers'] = headers;
            }

            returnData['content'] = htmlDOM.window.document.body.innerHTML;

            return returnData;
        } catch (e) {
            LoggingService.getInstance().error(e);
        }
    }

    public static buildHtmlStructur(
        content: string, additionalHeader: string[] = [], isNoteArticle?: boolean,
        application: string = 'agent-portal'
    ): string {
        const baseRoute = application === 'SSP'
            ? ConfigurationService.getEnvString('BASE_ROUTE_SSP') || ''
            : ConfigurationService.getEnvString('BASE_ROUTE') || '';

        return `
            <!DOCTYPE html>
            <html>
                <head>
                    ${additionalHeader.join('\n')}
                    ${isNoteArticle ? `<link rel="stylesheet" href="${baseRoute}/static/applications/application/lasso-less.css">` : ''}
                    ${isNoteArticle ? `<link rel="stylesheet" href="${baseRoute}/static/article.css">` : ''}
                </head>
                <body>
                    ${content}
                </body>
            </html>
        `;
    }

}