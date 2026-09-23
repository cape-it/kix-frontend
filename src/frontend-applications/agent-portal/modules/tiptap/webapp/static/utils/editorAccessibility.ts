/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

export interface TiptapAccessibilityLayer {
    hint: HTMLDivElement;
    dialog: HTMLDivElement;
    open: () => void;
    close: () => void;
    destroy: () => void;
}

function isEditorFocus(editor: any): boolean {
    const active = document.activeElement;
    const editorDom = editor?.view?.dom as HTMLElement | undefined;

    if (!active || !editorDom) return false;

    return active === editorDom || editorDom.contains(active);
}

function findEditorToolbar(editor: any): HTMLElement | null {
    const editorDom = editor?.view?.dom as HTMLElement | undefined;

    if (!editorDom) {
        return document.querySelector('.tiptap-toolbar') as HTMLElement | null;
    }

    const root =
        editorDom.closest('.article-body, .tiptap-editor, .tiptap-wrapper, form') ??
        editorDom.parentElement ??
        document;

    return (
        root.querySelector('.tiptap-toolbar') as HTMLElement | null
    ) ?? (
            document.querySelector('.tiptap-toolbar') as HTMLElement | null
        );
}

export function createEditorAccessibilityLayer(
    editorId: string,
    getEditor: () => any
): TiptapAccessibilityLayer {
    if (document.querySelector('div.tiptap-a11y-dialog')) {
        return;
    }
    const hint = document.createElement('div');
    hint.id = `${editorId}-accessibility-help-hint`;
    hint.className = 'sr-only';
    hint.textContent = 'Press Alt plus 0 to open editor accessibility help.';

    const overlay = document.createElement('div');
    overlay.className = 'tiptap-a11y-dialog-overlay';
    overlay.style.display = 'none';
    overlay.setAttribute('role', 'presentation');

    Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '99999',
        background: 'rgba(0, 0, 0, 0.35)',
        alignItems: 'center',
        justifyContent: 'center',
    });

    const dialog = document.createElement('div');
    dialog.className = 'tiptap-a11y-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', `${editorId}-a11y-title`);

    Object.assign(dialog.style, {
        width: 'min(560px, calc(100vw - 48px))',
        maxHeight: 'min(640px, calc(100vh - 80px))',
        background: '#fff',
        color: '#1f2937',
        borderRadius: '10px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
        padding: '0',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
    });

    const rowStyle = 'text-align:left;padding:6px;border-bottom:1px solid #e5e7eb;';
    const cellStyle = 'padding:6px;border-bottom:1px solid #e5e7eb;';

    dialog.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 18px;border-bottom:1px solid #e5e7eb;flex:0 0 auto;">
            <h2 id="${editorId}-a11y-title" style="margin:0;font-size:18px;">
                Editor accessibility help
            </h2>
            <button type="button" class="tiptap-a11y-close" aria-label="Close accessibility help"
                style="border:0;background:transparent;font-size:26px;line-height:1;cursor:pointer;">
                ×
            </button>
        </div>

        <div
            class="tiptap-a11y-content"
            tabindex="0"
            role="document"
            aria-label="Accessibility help content"
            style="padding:14px 18px;overflow:auto;flex:1 1 auto;"
        >
            <p style="margin:0 0 14px 0;">
                Below you can find keyboard shortcuts available in the editor.
            </p>

            <h3 style="margin:14px 0 8px 0;font-size:15px;">Content editing keystrokes</h3>
            <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
                <tbody>
                    <tr><th scope="row" style="${rowStyle}">Bold text</th><td style="${cellStyle}">Ctrl + B</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Copy selected content</th><td style="${cellStyle}">Ctrl + C</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Create link</th><td style="${cellStyle}">Ctrl + K</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Find in browser/document</th><td style="${cellStyle}">Ctrl + F</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Insert a paragraph</th><td style="${cellStyle}">Enter</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Insert a soft break</th><td style="${cellStyle}">Shift + Enter</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Italic text</th><td style="${cellStyle}">Ctrl + I</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Paste content</th><td style="${cellStyle}">Ctrl + V</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Paste as plain text</th><td style="${cellStyle}">Ctrl + Shift + V</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Redo</th><td style="${cellStyle}">Ctrl + Y / Ctrl + Shift + Z</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Select all editor content</th><td style="${cellStyle}">Ctrl + A / Cmd + A / Alt + A</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Strikethrough text</th><td style="${cellStyle}">Ctrl + Shift + X</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Underline text</th><td style="${cellStyle}">Ctrl + U</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Undo</th><td style="${cellStyle}">Ctrl + Z</td></tr>
                </tbody>
            </table>

            <h3 style="margin:14px 0 8px 0;font-size:15px;">Widget keystrokes</h3>
            <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
                <tbody>
                    <tr><th scope="row" style="${rowStyle}">Insert a paragraph after selected widget</th><td style="${cellStyle}">Enter</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Insert a paragraph before selected widget</th><td style="${cellStyle}">Shift + Enter</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Move caret after/before widget</th><td style="${cellStyle}">Arrow keys</td></tr>
                </tbody>
            </table>

            <h3 style="margin:14px 0 8px 0;font-size:15px;">List keystrokes</h3>
            <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
                <tbody>
                    <tr><th scope="row" style="${rowStyle}">Increase list item indent</th><td style="${cellStyle}">Tab</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Decrease list item indent</th><td style="${cellStyle}">Shift + Tab</td></tr>
                </tbody>
            </table>

            <h3 style="margin:14px 0 8px 0;font-size:15px;">Table cell keystrokes</h3>
            <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
                <tbody>
                    <tr><th scope="row" style="${rowStyle}">Move to next cell</th><td style="${cellStyle}">Tab</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Move to previous cell</th><td style="${cellStyle}">Shift + Tab</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Navigate through table</th><td style="${cellStyle}">Arrow keys</td></tr>
                </tbody>
            </table>

            <h3 style="margin:14px 0 8px 0;font-size:15px;">User interface navigation</h3>
            <table style="width:100%;border-collapse:collapse;">
                <tbody>
                    <tr><th scope="row" style="${rowStyle}">Open accessibility help</th><td style="${cellStyle}">Alt + 0</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Focus editor toolbar</th><td style="${cellStyle}">Alt + 1</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Move through toolbar controls</th><td style="${cellStyle}">Left / Right Arrow</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Move to first / last toolbar control</th><td style="${cellStyle}">Home / End</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Navigate dropdown options</th><td style="${cellStyle}">Up / Down Arrow</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Activate focused toolbar control</th><td style="${cellStyle}">Enter / Space</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Return to editor</th><td style="${cellStyle}">Escape / Tab</td></tr>
                    <tr><th scope="row" style="${rowStyle}">Close dialog or menu</th><td style="${cellStyle}">Escape</td></tr>
                </tbody>
            </table>
        </div>
    `;

    overlay.appendChild(dialog);

    const closeButton = dialog.querySelector('.tiptap-a11y-close') as HTMLButtonElement;
    const content = dialog.querySelector('.tiptap-a11y-content') as HTMLElement;

    const close = (): void => {
        overlay.style.display = 'none';
        getEditor()?.commands?.focus?.();
    };

    const open = (): void => {
        overlay.style.display = 'flex';
        content.focus();
    };

    const focusToolbar = (): void => {
        const toolbar = findEditorToolbar(getEditor());

        const firstControl = toolbar?.querySelector(
            'button:not([disabled]), [tabindex="0"]'
        ) as HTMLElement | null;

        if (firstControl) {
            firstControl.tabIndex = 0;
            firstControl.focus();
        }
    };

    const openLinkDialog = (editor: any): void => {
        const toolbar = findEditorToolbar(editor);
        const linkButton = toolbar?.querySelector(
            'button[aria-label="Insert link"]'
        ) as HTMLButtonElement | null;

        if (linkButton && !linkButton.disabled) {
            linkButton.click();
        }
    };

    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
        const editor = getEditor();
        const key = event.key.toLowerCase();

        if (event.altKey && event.code === 'Digit0') {
            event.preventDefault();
            open();
            return;
        }

        if (!editor || !isEditorFocus(editor)) return;

        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'k') {
            event.preventDefault();
            openLinkDialog(editor);
            return;
        }

        if (event.altKey && key === 'a') {
            event.preventDefault();
            editor.chain().focus().selectAll().run();
            return;
        }

        if (
            event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            event.code === 'Digit1'
        ) {
            event.preventDefault();
            focusToolbar();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && !event.altKey && key === 'a') {
            event.preventDefault();
            editor.chain().focus().selectAll().run();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'b') {
            event.preventDefault();
            editor.chain().focus().toggleBold().run();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'i') {
            event.preventDefault();
            editor.chain().focus().toggleItalic().run();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'u') {
            event.preventDefault();
            editor.chain().focus().toggleUnderline().run();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && key === 'x') {
            event.preventDefault();
            editor.chain().focus().toggleStrike().run();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'z') {
            event.preventDefault();
            editor.chain().focus().undo().run();
            return;
        }

        if (
            ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && key === 'y') ||
            ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && key === 'z')
        ) {
            event.preventDefault();
            editor.chain().focus().redo().run();
        }
    };

    closeButton.addEventListener('click', close);

    overlay.addEventListener('keydown', (event: KeyboardEvent): void => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }

        if (
            (event.key === 'Enter' || event.key === ' ') &&
            event.target === closeButton
        ) {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }

        if (event.key !== 'Tab') {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        const focusTargets = [content, closeButton];
        const currentIndex = focusTargets.indexOf(
            document.activeElement as HTMLElement
        );

        const nextIndex = event.shiftKey
            ? currentIndex <= 0
                ? focusTargets.length - 1
                : currentIndex - 1
            : currentIndex === -1 || currentIndex === focusTargets.length - 1
                ? 0
                : currentIndex + 1;

        focusTargets[nextIndex].focus();
    });

    overlay.addEventListener('click', (event: MouseEvent): void => {
        if (event.target === overlay) {
            close();
        }
    });

    document.addEventListener('keydown', handleGlobalKeyDown, true);

    (overlay as any).open = open;
    (overlay as any).close = close;

    return {
        hint,
        dialog: overlay,
        open,
        close,
        destroy: (): void => {
            document.removeEventListener('keydown', handleGlobalKeyDown, true);
            hint.remove();
            overlay.remove();
        },
    };
}