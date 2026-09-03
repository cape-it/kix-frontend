export class EditorUtil {

    public static handleEsc(listenerElement: HTMLElement): void {

        if (listenerElement) {
            let shouldEscape = false;

            listenerElement.addEventListener('keydown', (event: KeyboardEvent) => {
                if (event.key === 'Escape' || event.key === 'Esc') {
                    shouldEscape = true;
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }

                if (event.key === 'Tab') {
                    if (shouldEscape) {
                        event.stopPropagation();
                        shouldEscape = false;
                        return;
                    }
                    return;
                }

                if (
                    event.key !== 'Shift'
                ) {
                    shouldEscape = false;
                }
            }, true);

            listenerElement.addEventListener('mousedown', () => {
                shouldEscape = false;
            });
        }

    }

    public static handleEscCodemirror(wrapper: HTMLElement, codeMirror: any): void {

        let shouldEscape: boolean = false;

        wrapper.addEventListener('keydown', (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'Esc') {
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
        }, true);

        codeMirror.on('mousedown', () => {
            shouldEscape = false;
        });
    }
}