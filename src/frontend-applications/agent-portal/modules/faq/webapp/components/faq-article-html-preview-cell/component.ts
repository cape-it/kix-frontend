/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ComponentContent } from '../../../../base-components/webapp/core/ComponentContent';
import { OverlayService } from '../../../../base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../base-components/webapp/core/OverlayType';
import { Cell } from '../../../../table/model/Cell';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { FAQArticle } from '../../../model/FAQArticle';
import { FAQArticleHandler } from '../../core/FAQArticleHandler';
import { ComponentState } from './ComponentState';

class Component extends AbstractMarkoComponent<ComponentState> {

    private faqArticle: FAQArticle;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        const cell: Cell = input.cell;
        if (cell) {
            this.faqArticle = cell.getRow().getRowObject().getObject();
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.title = await TranslationService.translate('Translatable#Show FAQ article preview');
    }

    public async showPreview(event: any): Promise<void> {
        if (event.key && event.key !== 'Enter') {
            return;
        }

        event.stopPropagation();
        event.preventDefault();

        const faqArticleHTML = await FAQArticleHandler.prepareFAQArticleHTML(this.faqArticle.ID);
        const attachmentSummary = await FAQArticleHandler.getAttachmentSummaryHTML(this.faqArticle.ID);
        const content = new ComponentContent(
            'editor', {
            value: attachmentSummary + faqArticleHTML,
            readOnly: true,
            useReadonlyStyle: true
        }
        );
        OverlayService.getInstance().openOverlay(
            OverlayType.INFO, null, content, this.faqArticle.Title, 'kix-icon-faq', false, null, null, true
        );
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
