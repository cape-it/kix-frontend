/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractAction } from '../../../../base-components/webapp/core/AbstractAction';
import { ComponentContent } from '../../../../base-components/webapp/core/ComponentContent';
import { KIXModulesService } from '../../../../base-components/webapp/core/KIXModulesService';
import { OverlayService } from '../../../../base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../base-components/webapp/core/OverlayType';
import { Table } from '../../../../table/model/Table';

declare const bootstrap: any;

export class JobRunCleanUpAction extends AbstractAction<Table> {

    public async initAction(): Promise<void> {
        await super.initAction();
        this.text = 'Translatable#Clean Up';
        this.icon = 'fas fa-broom';
    }

    public canRun(): boolean {
        return true;
    }

    public async run(): Promise<void> {
        if (this.canRun()) {
            const modalArea = document.getElementById('kix-modal-area');
            if (modalArea) {
                const focusOnCloseElement = document.activeElement;
                const template = KIXModulesService.getComponentTemplate('job-run-cleanup-days-overlay');
                const content = template?.default?.renderSync({});
                content.appendTo(modalArea);

                const templateModal = new bootstrap.Modal('#job-run-cleanup-modal', { keyboard: true });
                templateModal?.show();

                const modalElement = document.getElementById('job-run-cleanup-modal');
                modalElement.addEventListener('hidden.bs.modal', (event) => {
                    modalElement?.remove();
                    if (focusOnCloseElement instanceof HTMLElement) {
                        if (focusOnCloseElement !== document.activeElement) {
                            (focusOnCloseElement as any).focus({ focusVisible: true });
                        }
                    }
                });
            }

        }
    }
}
