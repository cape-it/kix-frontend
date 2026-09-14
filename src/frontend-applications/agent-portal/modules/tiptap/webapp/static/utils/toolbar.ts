/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

const { addFindReplace } = require('./findReplaceModule');
const { createSpecialCharsDropdown } = require('./specialCharacters');
export function createToolbar(editor: any): HTMLDivElement {
    const toolbar: HTMLDivElement = document.createElement('div');
    toolbar.className = 'tiptap-toolbar';

    toolbar.setAttribute('role', 'toolbar');
    toolbar.setAttribute('aria-label', 'Editor formatting');

    const isSSP = ((): boolean => {
        const d = document;

        if (d.body?.dataset.app === 'ssp' || d.documentElement?.dataset.app === 'ssp') return true;
        if (d.body?.classList.contains('ssp') || d.body?.classList.contains('self-service-portal')) return true;
        if (d.querySelector('[data-app="ssp"], .ssp-app, .ssp-root, .self-service-portal')) return true;

        if (d.querySelector('script[src*="ssp-application"]')) return true;
        if (d.querySelector('link[href*="ssp-application"]')) return true;

        if (d.querySelector('script[src*="/static/applications/ssp-application/"]')) return true;

        return false;
    })();

    if (isSSP) {
        toolbar.style.setProperty('top', '69px', 'important');
    }

    const isTemplates = ((): boolean => {
        try {
            const p = (location?.pathname || '') + (location?.hash || '');
            return /\/templates(\/|$)/.test(p);
        } catch {
            return false;
        }
    })();

    if (isTemplates) {
        toolbar.style.setProperty('top', '33px', 'important');
    }

    const updateStickyTopForRoute = (): void => {
        const p = (location?.pathname || '') + (location?.hash || '');
        const nowTemplates = /\/templates(\/|$)/.test(p);

        if (nowTemplates) {
            toolbar.style.setProperty('top', '33px', 'important');
        } else if (isSSP) {
            toolbar.style.setProperty('top', '69px', 'important');
        } else {
            toolbar.style.removeProperty('top');
        }
    };

    window.addEventListener('popstate', updateStickyTopForRoute);
    window.addEventListener('hashchange', updateStickyTopForRoute);
    ['pushState', 'replaceState'].forEach((fn) => {
        const orig = history[fn as 'pushState' | 'replaceState'];
        history[fn as 'pushState' | 'replaceState'] = function (...args: any[]) {
            const ret = orig.apply(this, args as any);
            try { updateStickyTopForRoute(); } catch { }
            return ret;
        } as any;
    });

    updateStickyTopForRoute();

    let isSourceMode = false;
    let sourceTextarea: HTMLTextAreaElement | null = null;
    let skipNextFormatReapply = false;
    function reapplyActiveMarksInChain(
        chain: any,
        options: { includeHighlight?: boolean } = {},
    ): any {
        if (skipNextFormatReapply) {
            skipNextFormatReapply = false;
            return chain;
        }

        const includeHighlight = options.includeHighlight !== false;

        const isBold = editor.isActive('bold') || !!editor.storage.lastBold;
        const isItalic = editor.isActive('italic') || !!editor.storage.lastItalic;
        const isUnderline = editor.isActive('underline') || !!editor.storage.lastUnderline;
        const isStrike = editor.isActive('strike') || !!editor.storage.lastStrike;

        const ts = editor.getAttributes('textStyle') || {};
        const currentFont =
            ts.fontFamily ?? editor.storage.lastFontFamily ?? 'Arial';
        const currentSize =
            ts.fontSize ?? editor.storage.lastFontSize ?? null;
        const currentColor =
            ts.color ?? editor.storage.lastFontColor ?? null;

        if (isBold) chain = chain.setMark('bold');
        if (isItalic) chain = chain.setMark('italic');
        if (isUnderline) chain = chain.setMark('underline');
        if (isStrike) chain = chain.setMark('strike');

        if (includeHighlight) {
            const currentHighlight =
                editor.getAttributes('highlight')?.color ??
                editor.storage.lastHighlightColor ??
                null;

            if (currentHighlight) {
                chain = chain.setHighlight({ color: currentHighlight });
            }
        }

        chain = chain.setFontFamily(currentFont);
        if (currentSize) chain = chain.setFontSize(currentSize);
        if (currentColor) chain = chain.setColor(currentColor);

        return chain;
    }

    function clearStoredHighlightMark(): void {
        try {
            const { state, view } = editor;
            const currentMarks = state.storedMarks || state.selection.$from.marks();
            const nextMarks = Array.from(currentMarks || []).filter(
                (mark: any) => mark?.type?.name !== 'highlight',
            );

            view.dispatch(
                state.tr.setStoredMarks(nextMarks.length ? nextMarks : null),
            );
        } catch {
            // noop
        }
    }

    const alignableTypes = ['heading', 'customParagraph'] as const;
    const getCurrentAlign = (): any => {
        for (const t of alignableTypes) {
            const ta = editor.getAttributes(t as any)?.textAlign;
            if (ta) return ta;
        }
        return null;
    };

    const toggleAlign = (value: 'left' | 'center' | 'right' | 'justify'): void => {
        const current = getCurrentAlign();
        const isImage = editor.state.doc.nodeAt(editor.state.selection.from)?.type?.name === 'resizableImage';

        if (isImage) {
            alignImage(editor, value);
            return;
        }

        let chain = editor.chain().focus();
        if (current === value) {
            chain = chain.unsetTextAlign();
        } else {
            chain = chain.setTextAlign(value);
        }
        reapplyActiveMarksInChain(chain).run();
    };

    function sanitizeHtmlForTiptap(raw: string): string {
        let h = (raw ?? '').toString();
        h = h.replace(/<!--[\s\S]*?-->/g, '');
        h = h.replace(/<\/?(?:tbody|thead|tfoot)\b[^>]*>/gi, '');
        h = h.replace(/>\s*[\r\n]\s*</g, '><');
        h = h.replace(/<span\b[^>]*>([ \t]+)<\/span>/gi, '$1');
        return h.trim();
    }

    function withContentCheckDisabled(editor: any, fn: () => void): void {
        const prev = !!editor.options?.enableContentCheck;
        try {
            if (prev && typeof editor.setOptions === 'function') {
                editor.setOptions({ enableContentCheck: false });
            }
            fn();
        } finally {
            if (prev && typeof editor.setOptions === 'function') {
                editor.setOptions({ enableContentCheck: true });
            }
        }
    }


    function updateActiveButtons(): void {
        const superscriptActive = editor.isActive('superscript');
        const subscriptActive = editor.isActive('subscript');

        toolbar.querySelectorAll('button').forEach((btn) => {
            const checker = (btn as any)._checkActive;

            if (typeof checker === 'function') {
                const active = checker();

                btn.classList.toggle('is-active', active);

                if (btn.hasAttribute('aria-pressed')) {
                    btn.setAttribute('aria-pressed', String(active));
                }
            }

            const icon = btn.querySelector('i')?.classList?.value || '';

            if (icon.includes('fa-superscript')) {
                btn.disabled = subscriptActive;
                btn.title = subscriptActive ? 'Cannot use Superscript while Subscript is active' : 'Superscript';
                btn.setAttribute('aria-disabled', String(subscriptActive));
            }

            if (icon.includes('fa-subscript')) {
                btn.disabled = superscriptActive;
                btn.title = superscriptActive ? 'Cannot use Subscript while Superscript is active' : 'Subscript';
                btn.setAttribute('aria-disabled', String(superscriptActive));
            }
        });
    }

    editor.on('selectionUpdate', updateActiveButtons);
    editor.on('update', updateActiveButtons);
    editor.on('transaction', ({ transaction }) => {
        if (
            transaction.docChanged ||
            transaction.selectionSet ||
            transaction.storedMarksSet
        ) {
            updateActiveButtons();
        }
    });
    editor.view.dom.addEventListener('keyup', (e: KeyboardEvent) => {
        if (e.key === 'Enter') updateActiveButtons();
    });

    function alignImage(editor, align = 'left'): any {
        const { state } = editor;
        const { selection } = state;
        const pos = selection.from;
        const node = state.doc.nodeAt(pos);

        if (node?.type.name === 'resizableImage') {
            editor
                .chain()
                .focus()
                .command(({ tr }) => {
                    tr.setNodeMarkup(pos, undefined, {
                        ...node.attrs,
                        align,
                    });
                    return true;
                })
                .run();
        }
    }

    function ensureTextCursorInsideCell(): void {
        try {
            const { state } = editor;
            const sel: any = state.selection;

            if (sel?.$from?.parent?.isTextblock) return;

            if (sel?.$anchorCell) {
                const base = sel.$anchorCell.pos;
                for (const off of [1, 2, 3, 4, 5]) {
                    const p = base + off;
                    const $r = state.doc.resolve(Math.min(p, state.doc.content.size));
                    if ($r.parent?.isTextblock) {
                        editor.chain().setTextSelection(p).run();
                        return;
                    }
                }
            }

            const $from = sel?.$from;
            if ($from) {
                for (let d = $from.depth; d > 0; d--) {
                    const n = $from.node(d);
                    if (n?.type?.name === 'tableCell' || n?.type?.name === 'tableHeader') {
                        const start = $from.start(d);
                        for (const off of [1, 2, 3, 4, 5]) {
                            const p = start + off;
                            const $r = state.doc.resolve(Math.min(p, state.doc.content.size));
                            if ($r.parent?.isTextblock) {
                                editor.chain().setTextSelection(p).run();
                                return;
                            }
                        }
                        break;
                    }
                }
            }
        } catch {
            // noop
        }
    }

    function formatHtmlPretty(html: string): string {
        let formatted = '';
        const reg = /(>)(<)(\/*)/g;
        html = html.replace(reg, '$1\n$2$3');
        let pad = 0;
        html.split('\n').forEach((node) => {
            let indent = 0;
            if (node.match(/^<\/\w/)) {
                if (pad !== 0) pad -= 1;
            } else if (node.match(/^<\w[^>]*[^/]>/)) {
                indent = 1;
            }
            formatted += '  '.repeat(pad) + node + '\n';
            pad += indent;
        });
        return formatted.trim();
    }
    const createIconButton = (
        iconClass: string,
        command: () => void,
        tooltip: string = '',
        checkActive?: () => boolean,
        shortcut?: string
    ): HTMLButtonElement => {
        const button: HTMLButtonElement = document.createElement('button');

        button.className = 'btn btn-sm btn-outline-secondary';
        button.type = 'button';
        button.title = shortcut ? `${tooltip} (${shortcut})` : tooltip;

        button.setAttribute('aria-label', tooltip || 'Editor command');

        if (shortcut) {
            button.setAttribute('aria-keyshortcuts', shortcut);
        }

        if (checkActive) {
            button.setAttribute('aria-pressed', 'false');
        }

        button.addEventListener('click', (ev: MouseEvent): void => {
            ev.preventDefault();
            ev.stopPropagation();

            ensureTextCursorInsideCell();

            command();
            updateActiveButtons();
            closeOtherToolbarOverlays();
        });

        button.addEventListener('keydown', (ev: KeyboardEvent): void => {
            if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                button.click();
            }
        });

        const wrapper = document.createElement('span');
        wrapper.className = 'icon-wrapper';
        wrapper.setAttribute('aria-hidden', 'true');

        const icon = document.createElement('i');
        icon.className = iconClass;
        icon.setAttribute('aria-hidden', 'true');

        wrapper.appendChild(icon);
        button.appendChild(wrapper);

        (button as any)._checkActive = checkActive;

        return button;
    };

    const closeOtherToolbarOverlays = (except?: HTMLElement): void => {
        const overlaySelector = [
            '.dropdown-menu',
            '.tiptap-color-dropdown-menu',
            '.image-dropdown-menu',
            '.tiptap-specialchars-menu',
        ].join(', ');

        toolbar.querySelectorAll<HTMLElement>(overlaySelector).forEach((menu) => {
            if (menu !== except) {
                menu.style.display = 'none';
            }
        });

        toolbar
            .querySelectorAll<HTMLElement>('[aria-expanded="true"]')
            .forEach((control) => {
                const belongsToExcept =
                    !!except &&
                    (
                        control.contains(except) ||
                        control.parentElement?.contains(except)
                    );

                if (!belongsToExcept) {
                    setAriaExpanded(false, control);
                    control.classList.remove('is-active');
                }
            });
    };

    function createDropdown(
        label: string,
        items: {
            label: string;
            action: () => void;
            fontFamily?: string;
            buttonLabel?: string;
            previewClass?: string;
            previewStyle?: Partial<CSSStyleDeclaration>;
        }[],
        classPrefix: string,
        updateButtonLabel: boolean = true
    ): HTMLDivElement {
        const wrapper = document.createElement('div');
        wrapper.className = `custom-dropdown-wrapper ${classPrefix}-wrapper position-relative d-inline-block`;

        const button = document.createElement('button');
        button.className = `btn btn-sm ${classPrefix}-button`;
        button.type = 'button';
        button.title = label;

        Object.assign(button.style, {
            padding: '4px 12px',
            border: '1px solid #ced4da',
            borderRadius: '8px',
            backgroundColor: '#fff',
            cursor: 'pointer',
            textAlign: 'left',
            position: 'relative',
            display: 'inline-flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '14px',
            width: 'auto',
            flexWrap: 'nowrap',
            gap: '8px',
            minHeight: '36px'
        });
        setAriaExpanded(false, button);

        const labelSpan = document.createElement('span');
        labelSpan.className = `${classPrefix}-button-label`;
        labelSpan.textContent = label;

        const caret = document.createElement('span');
        caret.textContent = '▾';
        Object.assign(caret.style, {
            marginLeft: 'auto',
            fontSize: '12px',
            paddingLeft: '6px',
            flex: '0 0 auto',
        });

        button.appendChild(labelSpan);
        button.appendChild(caret);

        const menu = document.createElement('div');
        menu.className = `dropdown-menu ${classPrefix}-menu show`;
        Object.assign(menu.style, {
            display: 'none',
            position: 'absolute',
            zIndex: '1000',
            minWidth: '220px',
            maxHeight: '280px',
            overflowY: 'auto',
            border: '1px solid #ced4da',
            borderRadius: '10px',
            backgroundColor: '#fff',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
            marginTop: '6px',
            padding: '6px',
        });

        items.forEach(({ label, action, fontFamily, buttonLabel, previewClass, previewStyle }) => {
            const item = document.createElement('div');
            item.className = `dropdown-item ${classPrefix}-item`;

            Object.assign(item.style, {
                padding: '8px 12px',
                cursor: 'pointer',
                backgroundColor: '#fff',
                lineHeight: '1.35',
                minHeight: '40px',
                display: 'flex',
                alignItems: 'center',
                borderRadius: '8px',
                borderBottom: 'none',
                color: '#1f2937',
            });

            item.setAttribute('aria-label', label);

            const content = document.createElement('span');
            content.className = `${classPrefix}-item-label`;

            if (previewClass) {
                content.classList.add(previewClass);
            }

            if (previewStyle) {
                Object.assign(content.style, previewStyle);
            }

            if (fontFamily) {
                content.style.fontFamily = fontFamily;
            }

            content.textContent = label;
            item.appendChild(content);

            item.onmouseenter = (): void => {
                item.style.backgroundColor = '#eef6fb';
                item.style.color = '#0a7cb3';
            };

            item.onmouseleave = (): void => {
                item.style.backgroundColor = '#fff';
                item.style.color = '#1f2937';
            };

            item.onclick = (): void => {
                menu.style.display = 'none';

                ensureTextCursorInsideCell();
                action();

                if (updateButtonLabel) {
                    labelSpan.textContent = buttonLabel || label;

                    if (fontFamily) {
                        labelSpan.style.fontFamily = fontFamily;
                    } else {
                        labelSpan.style.fontFamily = '';
                    }
                }
            };

            menu.appendChild(item);
        });

        button.onclick = (): void => {
            const isVisible = menu.style.display !== 'none';

            closeOtherToolbarOverlays(menu);

            menu.style.display = isVisible ? 'none' : 'block';
            setAriaExpanded(!isVisible, button);
        };

        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target as Node)) {
                menu.style.display = 'none';
                setAriaExpanded(false, button);
            }
        });

        wrapper.appendChild(button);
        wrapper.appendChild(menu);
        return wrapper;
    }

    function setAriaExpanded(expand: boolean, element: HTMLElement): void {
        if (element) {
            element.setAttribute('aria-expanded', expand.toString());
        }
    }

    const buttons: Array<{
        icon: string;
        action: () => void;
        tooltip: string;
        checkActive?: () => boolean;
        shortcut?: string;
    }> = [
            {
                icon: 'fas fa-bold',
                action: (): void => {
                    editor.chain().focus().toggleBold().run();
                    editor.storage.lastBold = editor.isActive('bold');
                },
                tooltip: 'Bold',
                shortcut: 'Control+B',
                checkActive: (): boolean => editor.isActive('bold'),
            },
            {
                icon: 'fas fa-italic',
                action: (): void => {
                    editor.chain().focus().toggleItalic().run();
                    editor.storage.lastItalic = editor.isActive('italic');
                },
                tooltip: 'Italic',
                shortcut: 'Control+I',
                checkActive: (): boolean => editor.isActive('italic'),
            },
            {
                icon: 'fas fa-underline',
                action: (): void => {
                    editor.chain().focus().toggleUnderline().run();
                    editor.storage.lastUnderline = editor.isActive('underline');
                },
                tooltip: 'Underline',
                shortcut: 'Control+U',
                checkActive: (): boolean => editor.isActive('underline'),
            },
            {
                icon: 'fas fa-strikethrough',
                action: (): void => {
                    editor.chain().focus().toggleStrike().run();
                    editor.storage.lastStrike = editor.isActive('strike');
                },
                tooltip: 'Strikethrough',
                shortcut: 'Alt+Shift+5',
                checkActive: (): boolean => editor.isActive('strike'),
            },
            {
                icon: 'fas fa-superscript',
                action: (): void => editor.chain().focus().toggleSuperscript().run(),
                tooltip: 'Superscript',
                shortcut: 'Control+.',
                checkActive: (): boolean => editor.isActive('superscript'),
            },
            {
                icon: 'fas fa-subscript',
                action: (): void => editor.chain().focus().toggleSubscript().run(),
                tooltip: 'Subscript',
                shortcut: 'Control+,',
                checkActive: (): boolean => editor.isActive('subscript'),
            },
            {
                icon: 'fas fa-list-ul',
                action: (): void => reapplyActiveMarksInChain(editor.chain().focus().toggleBulletList()).run(),
                tooltip: 'Bullet list',
                shortcut: 'Control+Shift+8',
                checkActive: (): boolean => editor.isActive('bulletList'),
            },
            {
                icon: 'fas fa-list-ol',
                action: (): void => reapplyActiveMarksInChain(editor.chain().focus().toggleOrderedList()).run(),
                tooltip: 'Numbered list',
                shortcut: 'Control+Shift+7',
                checkActive: (): boolean => editor.isActive('orderedList'),
            },
            {
                icon: 'fas fa-align-left',
                action: (): void => toggleAlign('left'),
                tooltip: 'Align left',
                shortcut: 'Control+Shift+L',
                checkActive: (): boolean => getCurrentAlign() === 'left',
            },
            {
                icon: 'fas fa-align-center',
                action: (): void => toggleAlign('center'),
                tooltip: 'Align center',
                shortcut: 'Control+Shift+E',
                checkActive: (): boolean => getCurrentAlign() === 'center',
            },
            {
                icon: 'fas fa-align-right',
                action: (): void => toggleAlign('right'),
                tooltip: 'Align right',
                shortcut: 'Control+Shift+R',
                checkActive: (): boolean => getCurrentAlign() === 'right',
            },
            {
                icon: 'fas fa-align-justify',
                action: (): void => toggleAlign('justify'),
                tooltip: 'Justify',
                shortcut: 'Control+Shift+J',
                checkActive: (): boolean => getCurrentAlign() === 'justify',
            },
            {
                icon: 'fas fa-link',
                action: (): void => {
                    const previousUrl = editor.getAttributes('link').href;
                    let url = prompt('Enter URL', previousUrl || 'https://');

                    if (url === null) return;
                    url = url.trim();

                    if (!/^https?:\/\//i.test(url)) {
                        url = 'https://' + url;
                    }

                    if (/\s/.test(url)) {
                        alert('URLs cannot contain spaces.');
                        return;
                    }

                    try {
                        const parsed = new URL(url);

                        if (
                            !parsed.hostname.startsWith('www.') &&
                            parsed.hostname.split('.').length === 2
                        ) {
                            const newHost = 'www.' + parsed.hostname;
                            url = `${parsed.protocol}//${newHost}${parsed.pathname}${parsed.search}${parsed.hash}`;
                        } else {
                            url = parsed.toString();
                        }

                        if (!parsed.hostname.includes('.')) {
                            alert('Please enter a valid URL.');
                            return;
                        }
                    } catch {
                        alert('Invalid URL format.');
                        return;
                    }

                    if (url === '') {
                        editor.chain().focus().unsetLink().run();
                    } else {
                        editor.chain().focus().setLink({ href: url }).run();
                    }
                },
                tooltip: 'Insert link',
                shortcut: 'Control+K',
                checkActive: (): boolean => editor.isActive('link'),
            },
            {
                icon: 'fas fa-quote-right',
                action: (): void => reapplyActiveMarksInChain(editor.chain().focus().toggleBlockquote()).run(),
                tooltip: 'Blockquote',
                shortcut: 'Control+Shift+B',
                checkActive: (): boolean => editor.isActive('blockquote'),
            },
            {
                icon: 'fas fa-code',
                action: (): void => reapplyActiveMarksInChain(editor.chain().focus().toggleCodeBlock()).run(),
                tooltip: 'Code block',
                shortcut: 'Control+Alt+C',
                checkActive: (): boolean => editor.isActive('codeBlock'),
            },
            {
                icon: 'fas fa-undo',
                action: (): void => editor.chain().focus().undo().run(),
                tooltip: 'Undo',
                shortcut: 'Control+Z',
            },
            {
                icon: 'fas fa-redo',
                action: (): void => editor.chain().focus().redo().run(),
                tooltip: 'Redo',
                shortcut: 'Control+Y',
            },
        ];

    // === Font Dropdown ===
    const fontFamilies = [
        'Arial',
        'Verdana',
        'Trebuchet MS',
        'Georgia',
        'Times New Roman',
        'Courier New',
        'Lucida Console',
        'Tahoma',
        'Palatino Linotype',
        'Impact'
    ];

    const fontDropdown = createDropdown(
        'Arial',
        fontFamilies.map((font) => ({
            label: font,
            fontFamily: font,
            action: (): void => {
                editor.chain().focus().setFontFamily(font).run();
                editor.storage.lastFontFamily = font;
            },
        })),
        'tiptap-font-dropdown'
    );

    toolbar.appendChild(fontDropdown);

    const fontButton = fontDropdown.querySelector('.tiptap-font-dropdown-button') as HTMLButtonElement;
    fontButton.title = 'Font Family';

    function updateFontFamilyButtonLabel(): void {
        const ts = editor.getAttributes('textStyle') || {};
        const currentFont = ts.fontFamily ?? editor.storage.lastFontFamily ?? 'Arial';

        if (fontButton && fontButton.childNodes[0]) {
            (fontButton.childNodes[0] as any).textContent = currentFont;
        }
        (fontButton as HTMLButtonElement).style.fontFamily = currentFont;
    }

    editor.on('transaction', updateFontFamilyButtonLabel);
    editor.on('selectionUpdate', updateFontFamilyButtonLabel);
    editor.on('update', updateFontFamilyButtonLabel);

    updateFontFamilyButtonLabel();

    // === Font Size ===
    const fontSizes = [
        { label: 'Default', size: null, previewSize: '14px', buttonLabel: '14px' },
        { label: '10px', size: '10', previewSize: '10px', buttonLabel: '10px' },
        { label: '12px', size: '12', previewSize: '12px', buttonLabel: '12px' },
        { label: '14px', size: '14', previewSize: '14px', buttonLabel: '14px' },
        { label: '16px', size: '16', previewSize: '16px', buttonLabel: '16px' },
        { label: '18px', size: '18', previewSize: '18px', buttonLabel: '18px' },
        { label: '20px', size: '20', previewSize: '20px', buttonLabel: '20px' },
        { label: '24px', size: '24', previewSize: '24px', buttonLabel: '24px' },
        { label: '30px', size: '30', previewSize: '30px', buttonLabel: '30px' },
        { label: '36px', size: '36', previewSize: '36px', buttonLabel: '36px' },
        { label: '48px', size: '48', previewSize: '48px', buttonLabel: '48px' },
        { label: '60px', size: '60', previewSize: '60px', buttonLabel: '60px' },
        { label: '72px', size: '72', previewSize: '72px', buttonLabel: '72px' },
    ];

    const fontSizeDropdown = createDropdown(
        '14px',
        fontSizes.map(({ label, size, previewSize, buttonLabel }) => ({
            label,
            buttonLabel,
            previewClass: size === null ? 'tt-fontsize-preview-default' : 'tt-fontsize-preview',
            previewStyle: {
                fontSize: previewSize,
                fontWeight: size === null ? '400' : '600',
                lineHeight: '1.15',
            },
            action: (): void => {
                if (size === null) {
                    editor.chain().focus().unsetFontSize().run();
                } else {
                    editor.chain().focus().setFontSize(size).run();
                }
                updateFontSizeButtonLabel();
            },
        })),
        'tiptap-fontsize-dropdown'
    );

    toolbar.appendChild(fontSizeDropdown);

    const fontSizeButton = fontSizeDropdown.querySelector('.tiptap-fontsize-dropdown-button') as HTMLButtonElement;
    fontSizeButton.title = 'Font Size';

    function updateFontSizeButtonLabel(): void {
        const labelSpan = fontSizeDropdown.querySelector('.tiptap-fontsize-dropdown-button-label') as HTMLElement | null;
        if (!labelSpan) return;

        const ts = editor.getAttributes('textStyle') || {};
        const fontSizeAttr = ts.fontSize ?? null;

        let label = '14px';
        if (fontSizeAttr) {
            const matched = fontSizes.find((f) => f.size === String(fontSizeAttr));
            label = matched?.label || `${fontSizeAttr}px`;
        }

        labelSpan.textContent = label;
    }

    editor.on('transaction', updateFontSizeButtonLabel);
    editor.on('selectionUpdate', updateFontSizeButtonLabel);
    editor.on('update', updateFontSizeButtonLabel);

    updateFontSizeButtonLabel();

    // === Heading Dropdown ===
    function reapplyMarksForHeading(chain: any): any {
        const isBold = editor.isActive('bold');
        const isItalic = editor.isActive('italic');
        const isUnderline = editor.isActive('underline');
        const isStrike = editor.isActive('strike');

        const ts = editor.getAttributes('textStyle') || {};
        const currentFont = ts.fontFamily ?? editor.storage.lastFontFamily ?? 'Arial';
        const currentColor = ts.color ?? editor.storage.lastFontColor ?? null;

        if (isBold) chain = chain.setMark('bold');
        if (isItalic) chain = chain.setMark('italic');
        if (isUnderline) chain = chain.setMark('underline');
        if (isStrike) chain = chain.setMark('strike');

        if (currentFont) chain = chain.setFontFamily(currentFont);
        if (currentColor) chain = chain.setColor(currentColor);

        return chain;
    }

    const headingOptions = [
        {
            label: 'Paragraph',
            buttonLabel: 'Paragraph',
            previewClass: 'tt-heading-preview-paragraph',
            action: (): void => {
                let chain = editor.chain().focus().setParagraph();
                chain = reapplyActiveMarksInChain(chain);
                chain.run();
            },
        },
        {
            label: 'Heading 1',
            buttonLabel: 'H1',
            previewClass: 'tt-heading-preview-h1',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 1 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
        {
            label: 'Heading 2',
            buttonLabel: 'H2',
            previewClass: 'tt-heading-preview-h2',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 2 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
        {
            label: 'Heading 3',
            buttonLabel: 'H3',
            previewClass: 'tt-heading-preview-h3',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 3 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
        {
            label: 'Heading 4',
            buttonLabel: 'H4',
            previewClass: 'tt-heading-preview-h4',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 4 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
        {
            label: 'Heading 5',
            buttonLabel: 'H5',
            previewClass: 'tt-heading-preview-h5',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 5 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
        {
            label: 'Heading 6',
            buttonLabel: 'H6',
            previewClass: 'tt-heading-preview-h6',
            action: (): void => {
                let chain = editor.chain().focus().unsetFontSize().setHeading({ level: 6 });
                chain = reapplyMarksForHeading(chain);
                chain.run();

                editor.storage.lastFontSize = null;
            },
        },
    ];

    const headingDropdown = createDropdown(
        'Paragraph',
        headingOptions,
        'tiptap-heading-dropdown'
    );

    const headingButton = headingDropdown.querySelector('.tiptap-heading-dropdown-button') as HTMLButtonElement;
    headingButton.title = 'Heading';

    toolbar.appendChild(headingDropdown);

    function updateHeadingButtonLabel(): void {
        const labelSpan = headingDropdown.querySelector('.tiptap-heading-dropdown-button-label') as HTMLElement | null;
        if (!labelSpan) return;

        let currentLabel = 'Paragraph';

        for (let i = 1; i <= 6; i++) {
            if (editor.isActive('heading', { level: i })) {
                currentLabel = `H${i}`;
                break;
            }
        }

        if (editor.isActive('paragraph')) {
            currentLabel = 'Paragraph';
        }

        labelSpan.textContent = currentLabel;
    }

    editor.on('transaction', updateHeadingButtonLabel);
    editor.on('selectionUpdate', updateHeadingButtonLabel);
    editor.on('update', updateHeadingButtonLabel);

    updateHeadingButtonLabel();

    // === Table Dropdown ===
    const tableDropdown = createDropdown(
        'Table',
        [
            {
                label: 'Insert Table',
                action: (): void => {
                    const lastFont = editor.storage.lastFontFamily || 'Arial';
                    const lastSize = editor.storage.lastFontSize || null;
                    const lastColor = editor.storage.lastFontColor || null;

                    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();

                    setTimeout(() => {
                        ensureTextCursorInsideCell();

                        let chain = editor.chain().focus();
                        chain = chain.setFontFamily(lastFont);
                        if (lastSize) chain = chain.setFontSize(lastSize);
                        if (lastColor) chain = chain.setColor(lastColor);

                        chain.run();
                    }, 0);
                },
            },
            {
                label: 'Delete Table',
                action: (): void => {
                    editor.chain().focus().deleteTable().run();
                },
            },
        ],
        'tiptap-table-dropdown',
        false
    );

    const tableButton = tableDropdown.querySelector('.tiptap-table-dropdown-button') as HTMLButtonElement;
    tableButton.title = 'Table';

    toolbar.appendChild(tableDropdown);

    // === Highlight Dropdown ===
    const highlightColors = [
        { label: 'Clear Highlight', color: null },
        { label: 'Yellow', color: '#fff3b0' },
        { label: 'Green', color: '#d3f9d8' },
        { label: 'Blue', color: '#d0ebff' },
        { label: 'Red', color: '#ffe3e3' },
        { label: 'Purple', color: '#e5d5fa' },
        { label: 'Orange', color: '#ffe8cc' },
        { label: 'Teal', color: '#c3fae8' },
        { label: 'Pink', color: '#fcd5ce' },
        { label: 'Gray', color: '#f1f3f5' },
    ];

    const highlightDropdown = createDropdown(
        '',
        highlightColors.map(({ label, color }) => ({
            label,
            action: (): void => {
                let chain = editor.chain().focus();

                chain = chain.unsetHighlight();

                chain = reapplyActiveMarksInChain(chain, { includeHighlight: false });

                if (color !== null) {
                    chain = chain.setHighlight({ color });
                }

                chain.run();

                editor.storage.lastHighlightColor = color ?? null;

                if (color === null) {
                    clearStoredHighlightMark();
                }

                if (highlightIcon) {
                    highlightIcon.style.backgroundColor = color || 'transparent';
                }

                updateActiveButtons();
            },
        })),
        'tiptap-highlight-dropdown'
    );

    const highlightButton = highlightDropdown.querySelector('.tiptap-highlight-dropdown-button') as HTMLButtonElement;

    highlightButton.title = 'Highlight';

    highlightButton.innerHTML = `
  <span class="highlight-icon-wrapper" style="display: flex; align-items: center; gap: 6px;">
    <i class="fas fa-highlighter highlight-icon" style="padding: 4px; border-radius: 4px;"></i>
    <span style="font-size: 12px;">▾</span>
  </span>`;

    toolbar.appendChild(highlightDropdown);

    const highlightIcon = highlightButton.querySelector('.highlight-icon') as HTMLElement;

    const updateHighlightIndicator = (): void => {
        const currentColor = editor.getAttributes('highlight')?.color ?? null;

        if (highlightIcon) {
            highlightIcon.style.backgroundColor = currentColor || 'transparent';
        }
    };

    editor.on('selectionUpdate', updateHighlightIndicator);
    editor.on('transaction', ({ transaction }: any): void => {
        if (transaction.selectionSet || transaction.docChanged) {
            updateHighlightIndicator();
        }
    });
    editor.on('update', updateHighlightIndicator);

    updateHighlightIndicator();

    // === Text Color Picker ===

    const defaultTextColor = '#000000';

    const presetColors: string[] = [
        '#000000', '#333333', '#666666', '#999999', '#CCCCCC', '#FFFFFF',
        '#E03131', '#F08C00', '#FFD43B', '#37B24D', '#1098AD', '#4263EB', '#7048E8', '#D6336C',
    ];

    let recentColors: string[] = [];

    const getCurrentTextColor = (): string => {
        const ts = editor.getAttributes('textStyle') || {};
        const markColor = ts.color ?? null;
        return markColor ?? editor.storage.lastFontColor ?? defaultTextColor;
    };

    const applyTextColor = (color: string, recordRecent: boolean = true): void => {
        const chain = editor.chain().focus();

        chain.setColor(color);
        editor.storage.lastFontColor = color;
        editor.storage.__userSetColor = true;

        if (recordRecent) {
            if (!recentColors.includes(color)) {
                recentColors.unshift(color);
                if (recentColors.length > 8) {
                    recentColors = recentColors.slice(0, 8);
                }
            }
        }

        chain.run();
        updateColorIndicator();
        renderColorDropdownItems();
    };

    const textColorWrapper = document.createElement('div');
    textColorWrapper.className = 'custom-dropdown-wrapper tiptap-text-color-dropdown-wrapper position-relative d-inline-block';
    const textColorButton = document.createElement('button');
    textColorButton.type = 'button';
    textColorButton.classList.add(
        'btn',
        'btn-sm',
        'position-relative',
        'd-inline-flex',
        'align-items-center',
        'justify-content-center',
        'color-picker-wrapper',
        'tiptap-text-color-button'
    );
    Object.assign(textColorButton.style, {
        padding: '4px 12px',
        border: '1px solid #ced4da',
        borderRadius: '8px',
        backgroundColor: '#fff',
        cursor: 'pointer',
        textAlign: 'left',
        position: 'relative',
        display: 'inline-flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontSize: '14px',
        width: 'auto',
        flexWrap: 'nowrap',
        gap: '8px',
        minHeight: '36px'
    });
    textColorButton.title = 'Text color';
    textColorButton.setAttribute('aria-label', 'Text color');
    textColorButton.setAttribute('aria-haspopup', 'true');
    setAriaExpanded(false, textColorButton);

    const iconWrapper = document.createElement('span');
    iconWrapper.className = 'tiptap-text-color-icon';
    iconWrapper.style.display = 'flex';
    iconWrapper.style.flexDirection = 'column';
    iconWrapper.style.alignItems = 'center';
    iconWrapper.style.gap = '1px';

    const aIcon = document.createElement('span');
    aIcon.className = 'tiptap-text-color-letter';
    aIcon.textContent = 'A';
    aIcon.style.fontSize = '17px';
    aIcon.style.lineHeight = '16px';

    const underline = document.createElement('span');
    underline.className = 'tiptap-text-color-underline';
    underline.style.display = 'block';
    underline.style.width = '16px';
    underline.style.height = '2px';
    underline.style.borderRadius = '1px';
    underline.style.backgroundColor = defaultTextColor;

    iconWrapper.appendChild(aIcon);
    iconWrapper.appendChild(underline);

    const caretSpan = document.createElement('span');
    caretSpan.className = 'tiptap-text-color-caret';
    caretSpan.textContent = '▾';
    caretSpan.style.fontSize = '10px';
    caretSpan.style.marginLeft = '4px';

    const contentWrapper = document.createElement('span');
    contentWrapper.className = 'tiptap-text-color-content';
    contentWrapper.style.display = 'inline-flex';
    contentWrapper.style.alignItems = 'center';
    contentWrapper.style.gap = '2px';

    contentWrapper.appendChild(iconWrapper);
    contentWrapper.appendChild(caretSpan);
    textColorButton.appendChild(contentWrapper);

    const nativeColorInput = document.createElement('input');
    nativeColorInput.type = 'color';
    nativeColorInput.style.position = 'absolute';
    nativeColorInput.style.opacity = '0';
    nativeColorInput.style.pointerEvents = 'none';
    nativeColorInput.style.width = '1px';
    nativeColorInput.style.height = '1px';
    nativeColorInput.tabIndex = -1;

    nativeColorInput.addEventListener('input', (): void => {
        const value = nativeColorInput.value;
        if (value) {
            applyTextColor(value);
        }
    });

    textColorButton.appendChild(nativeColorInput);

    const colorDropdown = document.createElement('div');
    colorDropdown.className = 'tiptap-color-dropdown-menu';
    Object.assign(colorDropdown.style, {
        position: 'absolute',
        top: '100%',
        left: '0',
        marginTop: '2px',
        backgroundColor: '#fff',
        border: '1px solid #ccc',
        borderRadius: '4px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        display: 'none',
        minWidth: '220px',
        zIndex: '1000',
        padding: '6px',
    });
    colorDropdown.setAttribute('role', 'menu');

    const makeSectionTitle = (text: string): HTMLDivElement => {
        const el = document.createElement('div');
        el.textContent = text;
        Object.assign(el.style, {
            fontSize: '11px',
            textTransform: 'uppercase',
            color: '#777',
            margin: '4px 2px 2px 2px',
        });
        return el;
    };

    const makeColorGrid = (colors: string[], ariaPrefix: string): HTMLDivElement => {
        const wrap = document.createElement('div');
        Object.assign(wrap.style, {
            display: 'grid',
            gridTemplateColumns: 'repeat(8, 20px)',
            gap: '2px',
            marginBottom: '4px',
        });

        colors.forEach((color): void => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tiptap-color-swatch-btn';
            btn.setAttribute('role', 'menuitem');
            btn.setAttribute('aria-label', `${ariaPrefix} ${color}`);

            Object.assign(btn.style, {
                width: '20px',
                height: '20px',
                padding: '0',
                borderRadius: '2px',
                border: '1px solid #ccc',
                backgroundColor: color,
                cursor: 'pointer',
            });

            btn.onclick = (e: MouseEvent): void => {
                e.stopPropagation();
                ensureTextCursorInsideCell();
                applyTextColor(color);
                hideColorDropdown();
            };

            wrap.appendChild(btn);
        });

        return wrap;
    };

    const renderColorDropdownItems = (): void => {
        colorDropdown.innerHTML = '';

        const defaultBtn = document.createElement('button');
        defaultBtn.type = 'button';
        defaultBtn.className = 'dropdown-item';
        Object.assign(defaultBtn.style, {
            width: '100%',
            textAlign: 'left',
            padding: '4px 8px',
            fontSize: '13px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: '#000',
        });

        const defaultDot = document.createElement('span');
        Object.assign(defaultDot.style, {
            width: '14px',
            height: '14px',
            borderRadius: '3px',
            border: '1px solid #ccc',
            backgroundColor: defaultTextColor,
            display: 'inline-block',
        });

        const defaultLabel = document.createElement('span');
        defaultLabel.textContent = 'Default (Automatic)';

        defaultBtn.appendChild(defaultDot);
        defaultBtn.appendChild(defaultLabel);

        defaultBtn.onmouseenter = (): void => {
            defaultBtn.style.backgroundColor = '#0a7cb3';
            defaultBtn.style.color = '#fff';
        };
        defaultBtn.onmouseleave = (): void => {
            defaultBtn.style.backgroundColor = 'transparent';
            defaultBtn.style.color = '#000';
        };

        defaultBtn.onclick = (e: MouseEvent): void => {
            e.stopPropagation();
            ensureTextCursorInsideCell();
            applyTextColor(defaultTextColor);
            hideColorDropdown();
        };

        colorDropdown.appendChild(defaultBtn);

        colorDropdown.appendChild(makeSectionTitle('Preset'));
        colorDropdown.appendChild(makeColorGrid(presetColors, 'Preset color'));

        if (recentColors.length) {
            colorDropdown.appendChild(makeSectionTitle('Recent'));
            colorDropdown.appendChild(makeColorGrid(recentColors, 'Recent color'));
        }

        const customBtn = document.createElement('button');
        customBtn.type = 'button';
        customBtn.textContent = 'Custom color…';
        customBtn.className = 'dropdown-item';
        Object.assign(customBtn.style, {
            width: '100%',
            textAlign: 'left',
            padding: '4px 8px',
            fontSize: '13px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            marginTop: '4px',
            color: '#000',
        });

        customBtn.onmouseenter = (): void => {
            customBtn.style.backgroundColor = '#0a7cb3';
            customBtn.style.color = '#fff';
        };
        customBtn.onmouseleave = (): void => {
            customBtn.style.backgroundColor = 'transparent';
            customBtn.style.color = '#000';
        };

        customBtn.onclick = (e: MouseEvent): void => {
            e.stopPropagation();
            nativeColorInput.click();
        };

        colorDropdown.appendChild(customBtn);
    };

    const showColorDropdown = (): void => {
        renderColorDropdownItems();
        colorDropdown.style.display = 'block';
        setAriaExpanded(true, textColorButton);
        textColorButton.classList.add('is-active');
    };

    const hideColorDropdown = (): void => {
        colorDropdown.style.display = 'none';
        setAriaExpanded(false, textColorButton);
        textColorButton.classList.remove('is-active');
    };

    const toggleColorDropdown = (): void => {
        const isVisible = colorDropdown.style.display === 'block';

        closeOtherToolbarOverlays(colorDropdown);

        if (isVisible) {
            hideColorDropdown();
        } else {
            showColorDropdown();
        }
    };

    textColorButton.addEventListener('click', (e: MouseEvent): void => {
        if ((e.target as HTMLElement).closest('.tiptap-color-dropdown-menu')) return;
        e.stopPropagation();
        toggleColorDropdown();
    });

    document.addEventListener('click', (e: MouseEvent): void => {
        if (!toolbar.contains(e.target as Node)) {
            hideColorDropdown();
        }
    });

    textColorButton.appendChild(colorDropdown);
    textColorWrapper.appendChild(textColorButton);
    toolbar.appendChild(textColorWrapper);

    const updateColorIndicator = (): void => {
        const currentColor = getCurrentTextColor();
        const safeColor = currentColor || defaultTextColor;

        aIcon.style.color = safeColor;
        underline.style.backgroundColor = safeColor;
    };

    editor.on('selectionUpdate', updateColorIndicator);
    editor.on('transaction', ({ transaction }: any): void => {
        if (transaction.selectionSet || transaction.docChanged) {
            updateColorIndicator();
        }
    });
    editor.on('update', updateColorIndicator);

    updateColorIndicator();

    // === Resizable Image Input ===
    const resizableImageInput: HTMLInputElement = document.createElement('input');
    resizableImageInput.type = 'file';
    resizableImageInput.accept = 'image/*';
    resizableImageInput.style.display = 'none';

    resizableImageInput.onchange = (): void => {
        const file = resizableImageInput.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (): void => {
                const url: string = reader.result as string;

                editor.chain()
                    .insertContent({
                        type: 'resizableImage',
                        attrs: {
                            src: url,
                            width: 300,
                        },
                    })
                    .focus()
                    .run();

                setTimeout(() => {
                    editor.commands.focus();
                }, 0);
                resizableImageInput.value = '';
            };
            reader.readAsDataURL(file);
        }
    };

    const imageButtonWrapper = document.createElement('div');
    imageButtonWrapper.className = 'btn position-relative';
    imageButtonWrapper.title = 'Insert Image';
    imageButtonWrapper.tabIndex = 0;

    const imageIcon = document.createElement('i');
    imageIcon.className = 'fas fa-image';
    imageButtonWrapper.appendChild(imageIcon);

    const imageDropdown = document.createElement('div');
    imageDropdown.className = 'image-dropdown-menu';
    Object.assign(imageDropdown.style, {
        position: 'absolute',
        top: '100%',
        left: '0',
        marginTop: '2px',
        backgroundColor: '#fff',
        border: '1px solid #ccc',
        borderRadius: '4px',
        boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
        display: 'none',
        minWidth: '160px',
        zIndex: '1000',
    });
    setAriaExpanded(false, imageDropdown);

    imageDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    const createImageDropdownItem = (label: string, onClick: () => void): HTMLDivElement => {
        const item = document.createElement('div');
        item.textContent = label;
        item.className = 'dropdown-item';

        Object.assign(item.style, {
            padding: '6px 12px',
            cursor: 'pointer',
            textAlign: 'center',
            whiteSpace: 'nowrap',
            color: '#000',
            backgroundColor: '#fff',
            display: 'flex',
            alignItems: 'center',
            lineHeight: '1.4',
            height: '36px',
            borderBottom: '1px solid #eee',
            userSelect: 'none',
        });

        item.onmouseenter = (): void => {
            item.style.backgroundColor = '#0a7cb3';
            item.style.color = '#fff';
        };
        item.onmouseleave = (): void => {
            item.style.backgroundColor = '#fff';
            item.style.color = '#000';
        };

        item.onclick = (e): void => {
            e.stopPropagation();
            imageDropdown.style.display = 'none';
            onClick();
        };

        return item;
    };

    imageDropdown.appendChild(createImageDropdownItem('Upload from Computer', () => {
        resizableImageInput.click();
    }));

    imageDropdown.appendChild(createImageDropdownItem('Insert via URL', () => {
        const url = prompt('Enter image URL:', 'https://');
        if (url && url.trim() && url !== 'https://') {
            editor.chain()
                .focus()
                .insertContent({
                    type: 'resizableImage',
                    attrs: {
                        src: url.trim(),
                        width: 300,
                    },
                })
                .run();
        }
    }));

    imageButtonWrapper.onclick = (e): void => {
        if ((e.target as HTMLElement).closest('.image-dropdown-menu')) return;

        e.stopPropagation();
        const isVisible = imageDropdown.style.display === 'block';

        closeOtherToolbarOverlays(imageDropdown);

        imageDropdown.style.display = isVisible ? 'none' : 'block';
        setAriaExpanded(!isVisible, imageDropdown);
    };

    document.addEventListener('click', (e) => {
        if (!imageButtonWrapper.contains(e.target as Node)) {
            imageDropdown.style.display = 'none';
            setAriaExpanded(false, imageDropdown);
        }

    });

    imageButtonWrapper.appendChild(imageDropdown);
    toolbar.appendChild(imageButtonWrapper);
    toolbar.appendChild(resizableImageInput);

    // === Special Characters ===
    const specialChars = createSpecialCharsDropdown(editor, toolbar);
    const specialCharsButton: HTMLButtonElement = specialChars.button;
    const specialCharsMenu: HTMLDivElement = specialChars.menu;
    const specialCharsDropdown: HTMLDivElement = specialChars.wrapper;

    specialCharsButton?.addEventListener(
        'click',
        (): void => {
            if (specialCharsMenu && specialCharsMenu.style.display === 'none') {
                closeOtherToolbarOverlays(specialCharsMenu);
            }
        },
        true
    );

    toolbar.appendChild(specialCharsDropdown);

    // === Buttons ===
    buttons.forEach(({ icon, action, tooltip, checkActive, shortcut }: any) => {
        toolbar.appendChild(createIconButton(icon, action, tooltip, checkActive, shortcut));
    });

    // === Source Mode ===
    const toggleSourceModeButton = createIconButton(
        'fas fa-file-code',
        () => {
            isSourceMode = !isSourceMode;
            toggleSourceModeButton.classList.toggle('is-active', isSourceMode);

            const host = editor.options.element?.parentElement ?? toolbar.parentElement;

            if (isSourceMode) {
                const rawHtml = editor.getHTML();
                const formatted = formatHtmlPretty(rawHtml);

                sourceTextarea = document.createElement('textarea');
                sourceTextarea.className = 'source-mode-textarea';
                sourceTextarea.value = formatted;
                sourceTextarea.style.width = '100%';
                sourceTextarea.style.minHeight = '250px';

                editor.view.dom.style.display = 'none';
                host?.appendChild(sourceTextarea);
                sourceTextarea.focus();

                toolbar.querySelectorAll('button').forEach((btn) => {
                    if (btn !== toggleSourceModeButton) (btn as HTMLButtonElement).disabled = true;
                });

                const sync = (): void => {
                    if (!sourceTextarea) return;
                    const safeHtml = sanitizeHtmlForTiptap(sourceTextarea.value);
                    withContentCheckDisabled(editor, () => {
                        editor.commands.setContent(safeHtml, true, {
                            preserveWhitespace: 'full',
                        });
                    });
                };

                let t: number | undefined;
                const debouncedSync = (): void => {
                    window.clearTimeout(t);
                    t = window.setTimeout(sync, 200) as unknown as number;
                };

                sourceTextarea.addEventListener('input', debouncedSync);
                sourceTextarea.addEventListener('paste', () => setTimeout(sync, 0));

                (sourceTextarea as any)._sync = sync;
                (sourceTextarea as any)._debouncedSync = debouncedSync;
            } else {
                if (sourceTextarea) {
                    const sync = (sourceTextarea as any)._sync as () => void;
                    const debouncedSync = (sourceTextarea as any)._debouncedSync as () => void;

                    if (debouncedSync) sourceTextarea.removeEventListener('input', debouncedSync);

                    try {
                        if (sync) sync();
                    } catch (e) {
                        console.error('[SourceMode] final sync failed:', e);
                    }

                    sourceTextarea.remove();
                    sourceTextarea = null;
                }

                editor.view.dom.style.display = '';

                toolbar.querySelectorAll('button').forEach((btn) => {
                    (btn as HTMLButtonElement).disabled = false;
                });

                editor.commands.focus('end');
                updateActiveButtons();
            }
        },
        'Toggle Source Mode'
    );

    toolbar.appendChild(toggleSourceModeButton);

    // === Reset Button States ===
    const removeHighlightFromStoredMarks = (): void => {
        try {
            const { state, view } = editor;
            const currentMarks = state.storedMarks || state.selection.$from.marks();

            const nextMarks = Array.from(currentMarks || []).filter(
                (mark: any) => mark?.type?.name !== 'highlight',
            );

            view.dispatch(
                state.tr.setStoredMarks(nextMarks.length ? nextMarks : null),
            );
        } catch {
            // noop
        }
    };

    const forceClearHighlightState = (): void => {
        editor.storage.lastHighlightColor = null;
        editor.storage.__highlightClearedByUser = true;

        removeHighlightFromStoredMarks();

        try {
            const { state, view } = editor;
            const tr = state.tr;

            tr.removeStoredMark(state.schema.marks.highlight);

            view.dispatch(tr);
        } catch {
            // noop
        }
    };

    const clearFormattingButton = createIconButton(
        'fas fa-eraser',
        (): void => {
            ensureTextCursorInsideCell();

            const { state, view } = editor;

            const wantFamily = 'Arial';
            const wantSize = '14';
            const wantColor = defaultTextColor;

            try {
                editor
                    .chain()
                    .focus()
                    .clearNodes()
                    .setParagraph()
                    .unsetHighlight()
                    .unsetBold()
                    .unsetItalic()
                    .unsetUnderline()
                    .unsetStrike()
                    .setFontFamily(wantFamily)
                    .setFontSize(wantSize)
                    .setColor(wantColor)
                    .run();
            } catch {
                // fallback below still resets stored state
            }

            const marks: any[] = [];
            const m = state.schema.marks as any;

            if (m.textStyle) {
                marks.push(
                    m.textStyle.create({
                        fontFamily: wantFamily,
                        fontSize: wantSize,
                        color: wantColor,
                    }),
                );
            } else {
                if (m.fontFamily) {
                    marks.push(m.fontFamily.create({ fontFamily: wantFamily }));
                }

                if (m.fontSize) {
                    marks.push(m.fontSize.create({ fontSize: wantSize }));
                }

                if (m.color) {
                    marks.push(m.color.create({ color: wantColor }));
                }
            }

            const tr = editor.state.tr.setStoredMarks(marks);
            view.dispatch(tr);
            view.focus();

            forceClearHighlightState();

            editor.storage.lastFontFamily = wantFamily;
            editor.storage.lastFontSize = wantSize;
            editor.storage.lastFontColor = wantColor;

            editor.storage.lastBold = false;
            editor.storage.lastItalic = false;
            editor.storage.lastUnderline = false;
            editor.storage.lastStrike = false;

            skipNextFormatReapply = true;

            editor.storage.__userSetColor = true;

            const fontBtn = toolbar.querySelector('.tiptap-font-dropdown-button') as HTMLElement;
            if (fontBtn?.childNodes?.[0]) {
                (fontBtn.childNodes[0] as any).textContent = wantFamily;
            }

            const fontSizeBtn = toolbar.querySelector('.tiptap-fontsize-dropdown-button') as HTMLElement;
            if (fontSizeBtn?.childNodes?.[0]) {
                (fontSizeBtn.childNodes[0] as any).textContent = `${wantSize}px`;
            }

            if (highlightIcon) {
                highlightIcon.style.backgroundColor = 'transparent';
            }

            updateActiveButtons();
            updateColorIndicator();
            updateHighlightIndicator();
        },
        'Plain typing (reset)'
    );

    toolbar.appendChild(clearFormattingButton);

    // === Custom block indent/outdent commands ===
    const adjustIndent = (direction: 1 | -1): (() => void) => {
        return (): void => {
            const { state, view } = editor;
            const { from, to } = state.selection;
            const tr = state.tr;

            const currentFont = editor.getAttributes('fontFamily')?.fontFamily || 'Arial';
            const currentSize = editor.getAttributes('fontSize')?.fontSize;
            const currentColor = editor.getAttributes('color')?.color;
            const storedMarks = [];

            if (currentFont && state.schema.marks.fontFamily) {
                storedMarks.push(state.schema.marks.fontFamily.create({ fontFamily: currentFont }));
            }
            if (currentSize && state.schema.marks.fontSize) {
                storedMarks.push(state.schema.marks.fontSize.create({ fontSize: currentSize }));
            }
            if (currentColor && state.schema.marks.color) {
                storedMarks.push(state.schema.marks.color.create({ color: currentColor }));
            }

            let changed = false;

            state.doc.nodesBetween(from, to, (node, pos) => {
                const typeName = node.type.name;

                if (typeName === 'listItem') {
                    const listCommand = direction === 1 ? 'sinkListItem' : 'liftListItem';
                    let chain = editor.chain().focus()[listCommand]('listItem');
                    chain = reapplyActiveMarksInChain(chain);
                    chain.run();
                    changed = true;
                    return false;
                }

                if (['paragraph', 'heading', 'blockquote'].includes(typeName)) {
                    const currentStyle = node.attrs.style || '';
                    const match = currentStyle.match(/margin-left:\s*(\d+)em/);
                    const currentIndent = match ? parseInt(match[1], 10) : 0;
                    const newIndent = Math.max(0, currentIndent + direction * 2);

                    const filteredStyle = currentStyle
                        .split(';')
                        .map((s) => s.trim())
                        .filter((s) => s && !s.startsWith('margin-left'))
                        .join('; ');

                    const newStyle = newIndent > 0
                        ? `${filteredStyle}; margin-left: ${newIndent}em`.trim()
                        : filteredStyle;

                    tr.setNodeMarkup(pos, node.type, {
                        ...node.attrs,
                        style: newStyle || null,
                    }, node.marks);

                    changed = true;
                }
            });

            if (changed) {
                tr.setStoredMarks(storedMarks.length > 0 ? storedMarks : null);
                view.dispatch(tr);
                view.focus();
            }
        };
    };

    toolbar.appendChild(
        createIconButton('fas fa-indent', adjustIndent(1), 'Indent')
    );

    toolbar.appendChild(
        createIconButton('fas fa-outdent', adjustIndent(-1), 'Outdent')
    );

    // === Find & Replace ===
    addFindReplace(toolbar, editor, createIconButton);

    // === AccessibilityHelpButton ===
    const accessibilityHelpButton = createIconButton(
        'fas fa-universal-access',
        (): void => {
            const dialog = document.querySelector('.tiptap-a11y-dialog-overlay') as any;
            dialog?.open?.();
        },
        'Accessibility help',
        undefined,
        'Alt+0'
    );

    toolbar.appendChild(accessibilityHelpButton);

    return toolbar;
}