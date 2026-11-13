/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

export class EditorEscapeManager {

    private keydownListener: any;
    private mousedownListener: any;
    private listenerElement: HTMLElement;

    constructor(listenerElement: HTMLElement, codeMirror?: any) {
        if (listenerElement && codeMirror) {
            this.handleEscCodemirror(listenerElement, codeMirror);
        } else if (listenerElement) {
            this.handleEsc(listenerElement);
        }
    }

    private handleEsc(listenerElement: HTMLElement): void {
        if (listenerElement) {
            this.listenerElement = listenerElement;
            let shouldEscape = false;

            this.keydownListener = (event: KeyboardEvent): void => {
                if (event.key === 'Escape') {
                    shouldEscape = true;
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }

                if (event.key === 'Tab') {
                    if (shouldEscape) {
                        event.stopPropagation();
                        return;
                    }
                    return;
                }

                if (
                    event.key !== 'Shift'
                ) {
                    shouldEscape = false;
                }
            };
            listenerElement.addEventListener('keydown', this.keydownListener, true);

            this.mousedownListener = (): void => {
                shouldEscape = false;
            };
            listenerElement.addEventListener('mousedown', this.mousedownListener);
        }

    }

    private handleEscCodemirror(listenerElement: HTMLElement, codeMirror: any): void {

        if (listenerElement) {
            this.listenerElement = listenerElement;
            let shouldEscape: boolean = false;

            this.keydownListener = (event: KeyboardEvent): void => {
                if (event.key === 'Escape') {
                    shouldEscape = true;
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }

                if (event.key === 'Tab') {
                    if (shouldEscape) {
                        return;
                    }

                    event.preventDefault();
                    event.stopPropagation();

                    if (event.shiftKey) {
                        codeMirror.execCommand('indentLess');
                    } else {
                        if (codeMirror.somethingSelected()) {
                            codeMirror.indentSelection('add');
                        } else {
                            codeMirror.execCommand('insertSoftTab');
                        }
                    }
                    return;
                }
                if (event.key !== 'Shift') {
                    shouldEscape = false;
                }
            };
            listenerElement.addEventListener('keydown', this.keydownListener, true);

            this.mousedownListener = (): void => {
                shouldEscape = false;
            };
            listenerElement.addEventListener('mousedown', this.mousedownListener);
        }
    }

    public removeEventListeners(): void {
        if (this.keydownListener) {
            this.listenerElement.removeEventListener('keydown', this.keydownListener);
        }

        if (this.mousedownListener) {
            this.listenerElement.removeEventListener('mousedown', this.mousedownListener);
        }
    }
}