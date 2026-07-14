/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { ContextService } from '../../../../base-components/webapp/core/ContextService';
import { Cell } from '../../../../table/model/Cell';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';
import { LogFile } from '../../../model/LogFile';
import { ViewLogFileDialogContext } from '../../core/context/ViewLogFileDialogContext';
import { ComponentState } from './ComponentState';

class Component extends AbstractMarkoComponent<ComponentState> {

    private logFile: LogFile;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        const cell: Cell = input.cell;
        if (cell) {
            this.logFile = cell.getRow().getRowObject().getObject();
            this.state.canShow = this.logFile instanceof LogFile;
        }
    }

    public async onMount(): Promise<void> {
        await super.onMount();
        this.state.title = await TranslationService.translate('Translatable#View Log File');
    }

    public async showLogViewer(event: any): Promise<void> {
        if (event.key && event.key !== 'Enter') {
            return;
        }
        event.stopPropagation();
        event.preventDefault();
        ContextService.getInstance().setActiveContext(
            ViewLogFileDialogContext.CONTEXT_ID, this.logFile.ID, null, [['TIER', this.logFile.tier]]
        );
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
