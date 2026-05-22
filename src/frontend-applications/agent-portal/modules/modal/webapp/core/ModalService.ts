/**
 * Copyright (C) 2006-2026 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { KIXModulesService } from '../../../base-components/webapp/core/KIXModulesService';

declare const bootstrap: any;

export class ModalService {

    public static openModal(
        componentId: string, modalHTMLElementId: string, componentData: any,
        hideCallback?: () => void
    ): void {
        const modalArea = document.getElementById('kix-modal-area');
        if (modalArea) {
            const template = KIXModulesService.getComponentTemplate(componentId);
            const content = template?.default?.renderSync(componentData || {});
            content.appendTo(modalArea);

            const templateModal = new bootstrap.Modal('#' + modalHTMLElementId, {});
            templateModal?.show();

            const modalElement = document.getElementById(modalHTMLElementId);
            modalElement.addEventListener('hidden.bs.modal', (event) => {
                modalElement?.remove();
                if (hideCallback) {
                    hideCallback();
                }
            });
        }
    }

    public static closeModal(modalHTMLElementId: string): void {
        const modalArea = document.getElementById('kix-modal-area');
        if (modalArea) {
            const templateModal = new bootstrap.Modal('#' + modalHTMLElementId, {});
            templateModal?.hide();
        }
    }

}