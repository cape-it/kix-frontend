/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { Article } from '../../../model/Article';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';
import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { APIClient } from '../../../../../api-client/APIClient';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {
    private observerInterval: ReturnType<typeof setInterval> = null;
    private resizeTimeout: ReturnType<typeof setTimeout> = null;
    private resizeObserver: ResizeObserver;

    private article: Article = null;
    private isLoaded: boolean = false;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (this.article?.ChangeTime !== input.article?.ChangeTime) {
            this.article = input.article;
            this.state.url = APIClient.getUrl(`/tickets/${this.article?.TicketID}/articles/${this.article?.ArticleID}?prepareInline=true&application=agent-portal`);
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.prepareObserver();

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#Article content'
        ]);
    }

    public onDestroy(): void {
        super.onDestroy();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
    }

    private prepareObserver(): void {
        const frame = document.getElementById(this.state.frameId) as HTMLIFrameElement;
        if (frame) {
            clearInterval(this.observerInterval);

            if (window.ResizeObserver) {

                let containerWidth = frame.offsetWidth;
                this.resizeObserver = new ResizeObserver((entries) => {
                    if (frame.offsetWidth !== containerWidth) {
                        if (this.resizeTimeout) {
                            clearTimeout(this.resizeTimeout);
                        }

                        this.resizeTimeout = setTimeout(() => {
                            containerWidth = frame.offsetWidth;
                            BrowserUtil.setFrameHeight(this.state.frameId);
                            this.resizeTimeout = null;
                        }, 150);
                    }
                });

                this.resizeObserver.observe(frame);
            }
        }
        else if (!this.observerInterval) {
            this.observerInterval = setInterval(() => this.prepareObserver(), 500);
        }
    }

    public viewLoaded(event: any): void {
        if (!this.isLoaded) {
            this.isLoaded = true;
            const frame = document.getElementById(this.state.frameId) as HTMLIFrameElement;

            frame.addEventListener('load', () => {
                let frameDocument: Document;

                try {
                    frameDocument = frame.contentWindow.document;
                } catch (e) {
                    console.warn('iframe content not accessible due to cross-origin policy:', e);
                    return;
                }

                frame.contentDocument.body.style.marginTop = '0';
                BrowserUtil.setFrameHeight(this.state.frameId);
                (this as any).emit('updateMessageBodyHeight', frame.style.height);
                BrowserUtil.prepareFrameLinks(frameDocument);
                frame.contentDocument.body.style.overflow = 'auto';
            });
        }
    }
}

module.exports = Component;