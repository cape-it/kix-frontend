/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { CKEditorService } from '../../../../ck-editor/webapp/core/CKEditorService';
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
        this.state.title = await TranslationService.translate('Translatable#Insert into article');
    }

    public async importClicked(event: any): Promise<void> {
        if (event.key && event.key !== 'Enter') {
            return;
        }

        event.stopPropagation();
        event.preventDefault();

        CKEditorService.getInstance().getActiveEditor()?.disableFocusListener();
        setTimeout(async () => {
            await FAQArticleHandler.publishFAQArticleAsHTMLWithAttachments(this.faqArticle.ID);
        }, 500);
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
