/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { IdService } from '../../../../model/IdService';
import { BrowserUtil } from '../../../base-components/webapp/core/BrowserUtil';
import { KIXModulesService } from '../../../base-components/webapp/core/KIXModulesService';
import { ModalSettings } from '../../model/ModalSettings';

declare const bootstrap: any;

export class ToastUtil {

    private static showRefreshToastTimeout: any;

    public static async showInfoToast(message: string): Promise<void> {
        this.showToast('info-toast', { message });
    }

    public static async showErrorToast(message: string): Promise<void> {
        this.showToast('error-toast', { message });
    }

    public static async showSuccessToast(message: string): Promise<void> {
        this.showToast('success-toast', { message });
    }

    public static showRefreshToast(): void {
        if (this.showRefreshToastTimeout) {
            clearTimeout(this.showRefreshToastTimeout);
        }

        this.showRefreshToastTimeout = setTimeout(() => {
            this.showToast('refresh-app-toast', {});
        }, 200);
    }

    private static showToast(toastId: string, toastData: any = {}): void {
        const toastArea = document.getElementById('kix-toast-area');
        if (toastArea) {
            const focusOnCloseElement = document.activeElement;
            const template = KIXModulesService.getComponentTemplate(toastId);

            // create always new one with different id
            toastData.domToastId = IdService.generateDateBasedId(toastId);

            const content = template?.default?.renderSync(toastData);
            content.appendTo(toastArea);

            const templateToast = new bootstrap.Toast(`#${toastData.domToastId}`);
            templateToast.show();

            const toastElement = document.getElementById(toastData.domToastId);
            toastElement.addEventListener('hidden.bs.toast', (event) => {
                toastElement?.remove();
                if (focusOnCloseElement instanceof HTMLElement) {
                    if (focusOnCloseElement !== document.activeElement) {
                        (focusOnCloseElement as any).focus({ focusVisible: true });
                    }
                }
            });
            if (toastId === 'refresh-app-toast') {
                BrowserUtil.focusFirstFocusableChildElement(toastElement);
            }
        }
    }

    public static showConfirmModal(modalSettings: ModalSettings): void {
        const toastArea = document.getElementById('kix-toast-area');
        if (toastArea) {
            const focusOnCloseElement = document.activeElement;
            const confirmModalId = 'confirm-modal';

            let templateModal = null;
            let modalElement = null;

            const okCallback = modalSettings.confirmCallback;
            modalSettings.confirmCallback = (): void => {
                if (okCallback) {
                    okCallback();
                }

                templateModal?.hide();
                modalElement?.remove();
            };


            const cancelCallback = modalSettings.cancelCallback;
            modalSettings.cancelCallback = (): void => {
                if (cancelCallback) {
                    cancelCallback();
                }

                templateModal?.hide();
                modalElement?.remove();
            };

            const template = KIXModulesService.getComponentTemplate(confirmModalId);
            const content = template?.default?.renderSync(modalSettings);
            content.appendTo(toastArea);

            templateModal = new bootstrap.Modal(`#${confirmModalId}`);
            templateModal.show();

            modalElement = document.getElementById(confirmModalId);
            const handleKeydown = (event: any): void => {
                if (event.key === 'Escape') {
                    if (cancelCallback) {
                        cancelCallback();
                    }
                    modalElement.removeEventListener('keydown', handleKeydown);
                    templateModal?.hide();
                    modalElement?.remove();
                }
            };
            modalElement?.addEventListener('keydown', handleKeydown);
            modalElement?.addEventListener('hidden.bs.modal', (event) => {
                if (focusOnCloseElement instanceof HTMLElement) {
                    if (focusOnCloseElement !== document.activeElement) {
                        (focusOnCloseElement as any).focus({ focusVisible: true });
                    }
                }
            });
        }
    }

}