/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { BrowserUtil } from '../../core/BrowserUtil';
import { ComponentState } from './ComponentState';

export class Component extends AbstractMarkoComponent<ComponentState> {

    private updateTimeout: any;
    private isLoaded: boolean = false;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (Array.isArray(input.sandboxAttributes)) {
            for (const attribute of input.sandboxAttributes) {
                if (!this.state.sandboxAttributes.some((a) => a === attribute)) {
                    this.state.sandboxAttributes.push(attribute);
                }
            }
        }

        this.prepareContent(input.html, input.useKIXStyle);

        this.state.calculateHeight = input.calculateHeight;
        this.state.removeScrolling = input.removeScrolling;
        this.state.extraSpace = input.extraSpace;
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }

    public onDestroy(): void {
        super.onDestroy();
    }

    private prepareContent(html: string, useKIXStyle: boolean = false): void {
        if (this.updateTimeout) {
            clearTimeout(this.updateTimeout);
        }

        this.updateTimeout = setTimeout(async () => {
            const iframe: any = document.getElementById(`${this.state.frameId}`);
            if (iframe) {
                iframe.srcdoc = await BrowserUtil.buildHtmlStructur(html, useKIXStyle);
            }
        }, 150);
    }

    public viewLoaded(event: any): void {
        if (!this.isLoaded) {
            this.isLoaded = true;
            const frame = document.getElementById(this.state.frameId) as HTMLIFrameElement;

            frame.addEventListener('load', (ev) => {
                let frameDocument: Document;
                try {
                    frameDocument = frame.contentWindow.document;
                } catch (e) {
                    console.warn('iframe content not accessible due to cross-origin policy:', e);
                    return;
                }

                if (this.state.calculateHeight) {
                    BrowserUtil.setFrameHeight(this.state.frameId, this.state.extraSpace);
                    BrowserUtil.prepareFrameLinks(frameDocument);
                }
                BrowserUtil.checkAndAdjustIframe(frame);
            });
            if (this.state.removeScrolling && frame.contentDocument) {
                const innerHtmlElement = frame.contentDocument.documentElement;
                innerHtmlElement.style.overflow = 'hidden';
                frame.contentDocument.body.style.overflow = 'hidden';
            }
        }
    }

}

module.exports = Component;