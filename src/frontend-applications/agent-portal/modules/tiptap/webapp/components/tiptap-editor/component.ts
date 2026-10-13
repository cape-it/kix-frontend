/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractMarkoComponent } from '../../../../base-components/webapp/core/AbstractMarkoComponent';
import { createMentionPopup } from '../../static/utils/mentionPopup';
import { createToolbar } from '../../static/utils/toolbar';
import { ComponentState } from './ComponentState';
import { createWrapper } from '../../static/utils/editorDom';
import { TextmodulePlugin } from '../../core/TextmodulePlugin';
import { prepareHtmlForEmail } from '../../static/utils/prepareHtmlForEmail';
import {
    stripCkWrapperEverywhere,
    normalizeForTiptap,
    isEmptyEditorValue,
    inTextblock,
    moveIntoNewParagraph,
    applyLastUsedMarks,
    sanitizeTextmoduleHtml,
    sanitizeKixPlaceholderTextStyles,
    sanitizeJobVariableTextStyles,
    embedImageSrcIntoWrapper,
    repairImageSrcFromDataAttr,
    isLikelyImageUrl,
    inlineAllExternalImagesInHtml,
    fetchAsDataURL,
    toMarkArray,
    findTextStyleMark,
    hasOwnAttr,
    isEmptySelectionTextblock,
    isSelectionInsideQuotedContent,
    hasQuotedContent,
    hasQuotedReplyContent,
    syncLastTypographyFromSelection,
    applyDefaultsIntoEmptyBlock,
    installEmptyDocDefaultReset,
    setEditorToolbarVisibility,
    isFocusedQuotedReply,
    updateQuotedReplyClass,
    compactQuotedReplyHtml,
    removeEmptyQuotedParagraphs,
    syncHighlightLikeNormalMark,
    findLinkRangeFromDomAnchor,
    moveCursorAfterRemovedLink,
    isEmptyTiptapHtml,
    prepareHtmlWithPreservedJobWhitespace,
    findTextmoduleSuggestionMatch
} from '../../static/utils/helpers';
import { TiptapEditorService } from '../../core/TipTapEditorService';
import { EventService } from '../../../../base-components/webapp/core/EventService';
import { FormEvent } from '../../../../base-components/webapp/core/FormEvent';
import { createTableBubbleMenu } from '../../static/utils/tableBubbleMenu';
import {
    createEditorAccessibilityLayer,
    TiptapAccessibilityLayer,
} from '../../static/utils/editorAccessibility';
import {
    showLinkHoverPopup,
    hideLinkHoverPopup,
    requestHideLinkHoverPopup,
} from '../../static/utils/linkHoverPopup';

const getTiptap = (): any => (window as any).Tiptap;

let linkHoverRaf: number | null = null;

export class Component extends AbstractMarkoComponent<ComponentState> {
    private editor: any;
    private readOnly: boolean;
    private value: string;
    private changeTimeout: any;
    private editorTimeout = 1000;
    private changeListener: Array<() => null> = [];
    private focusListener: Array<(value: string) => null> = [];
    private toolbar: HTMLDivElement;
    private tableBubbleMenu?: HTMLDivElement;

    private focusListenerEnabled = true;

    private _onVisChange?: () => void;
    private _onBeforeUnload?: () => void;
    private _saveRaw?: () => void;

    private _lastEmittedValue: string;
    private _lastLocalEditorUpdateAt = 0;
    private _lastNonEmptyExternalValue: string;
    private _ignoredTransientEmptyValue = false;
    private accessibilityLayer?: TiptapAccessibilityLayer;

    private input: any;
    private editorContentElement: any;

    private toolbarShortcutHandler?: (event: KeyboardEvent) => void;
    private toolbarKeydownHandler?: (event: KeyboardEvent) => void;
    private toolbarFocusOutHandler?: (event: FocusEvent) => void;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
        this.changeListener = [];
        this.focusListener = [];
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.input = input;
        this.readOnly = input.readOnly ?? false;

        const repairedValue = repairImageSrcFromDataAttr(input.value ?? '');
        const compactedValue = compactQuotedReplyHtml(repairedValue);
        const newValue: string = compactedValue ?? '';
        this.value = newValue;

        if (!this.editor) {
            if (!this.isEmptyEditorValue(newValue)) {
                this._lastNonEmptyExternalValue = newValue;
            }
            return;
        }

        this.editor.setEditable(!this.readOnly);
        setEditorToolbarVisibility(this.toolbar, !this.readOnly);

        if (this.editorContentElement && typeof input?.invalid !== 'undefined') {
            this.editorContentElement.setAttribute('aria-invalid', input.invalid ? 'true' : 'false');
        }

        if (this.tableBubbleMenu && this.readOnly) {
            this.tableBubbleMenu.style.display = 'none';
        }

        const normalizedNewValue = normalizeForTiptap(newValue || '<p></p>');
        const currentValue = this.editor.getHTML() || '';

        const newValueIsEmpty = this.isEmptyEditorValue(normalizedNewValue);
        const currentValueIsEmpty = this.isEmptyEditorValue(currentValue);
        const lastEmittedIsEmpty = this.isEmptyEditorValue(this._lastEmittedValue);

        if (newValueIsEmpty && !currentValueIsEmpty && !lastEmittedIsEmpty) {
            updateQuotedReplyClass(this.editor);
            return;
        }

        const normalizedCurrentValue = normalizeForTiptap(currentValue || '<p></p>');

        if (
            newValueIsEmpty &&
            !currentValueIsEmpty &&
            this._lastNonEmptyExternalValue &&
            !this._ignoredTransientEmptyValue
        ) {
            this._ignoredTransientEmptyValue = true;
            return;
        }

        this._ignoredTransientEmptyValue = false;

        if (!newValueIsEmpty) {
            this._lastNonEmptyExternalValue = newValue;
        } else {
            this._lastNonEmptyExternalValue = undefined;
        }

        if (
            this._lastEmittedValue === newValue ||
            this._lastEmittedValue === normalizedNewValue ||
            normalizedCurrentValue === normalizedNewValue
        ) {
            return;
        }

        const isRecentLocalQuotedUpdate =
            hasQuotedReplyContent(this.editor) &&
            Date.now() - this._lastLocalEditorUpdateAt < 2000;

        if (isFocusedQuotedReply(this.editor) || isRecentLocalQuotedUpdate) {
            updateQuotedReplyClass(this.editor);
            return;
        }

        const { from, to } = this.editor.state.selection;

        this.editor.commands.setContent(normalizedNewValue, false, {
            preserveWhitespace: 'full',
        });

        removeEmptyQuotedParagraphs(this.editor);

        if (hasQuotedContent(this.editor) && !this.editor.storage.__userSetColor) {
            this.editor.storage.lastFontColor = null;
        }

        updateQuotedReplyClass(this.editor);

        const size = this.editor.state.doc.content.size;
        const safeFrom = Math.min(from, size);
        const safeTo = Math.min(to, size);

        this.editor.commands.setTextSelection({
            from: safeFrom,
            to: safeTo,
        });
    }

    private isEmptyEditorValue(value: string | undefined | null): boolean {
        if (!value) {
            return true;
        }

        const normalized = normalizeForTiptap(value).trim();

        return normalized === '' ||
            normalized === '<p></p>' ||
            normalized === '<p><br></p>';
    }

    private setEditorToolbarVisibility(visibility: boolean): void {
        if (visibility && this.toolbar?.classList.contains('d-none')) {
            this.toolbar.classList.remove('d-none');
        } else if (!visibility && !this.toolbar?.classList.contains('d-none')) {
            this.toolbar?.classList.add('d-none');
        }
    }

    public async onMount(): Promise<void> {
        const mountElement = document.querySelector(`#${this.state.editorId}`) as HTMLElement | null;
        const Tiptap = getTiptap();

        if (!mountElement || !Tiptap?.Editor || !Tiptap?.StarterKit) {
            console.warn('Tiptap not available (bundle not loaded or blocked).');
            return;
        }

        const comp = this;
        (window as any).__currentEditor = (): any => comp.editor;

        const isJobContext = (): boolean => {
            try {
                const contextId = String(
                    comp.context?.getConfiguration?.()?.id || ''
                );

                const route =
                    `${window.location.pathname || ''}${window.location.hash || ''}`;

                return /job/i.test(contextId) ||
                    /(?:^|[\/#])jobs?(?:[\/?#]|$)/i.test(route);
            } catch {
                return false;
            }
        };

        const getPreparedEditorHtml = (): string => {
            if (!comp.editor) {
                return '';
            }

            let rawHtml = comp.editor.getHTML() || '';
            const rawImgCount = (rawHtml.match(/<img\b/gi) || []).length;

            rawHtml = embedImageSrcIntoWrapper(rawHtml);

            let preparedHtml = rawHtml;

            try {
                preparedHtml = prepareHtmlWithPreservedJobWhitespace(
                    rawHtml,
                    isJobContext(),
                    prepareHtmlForEmail
                );
            } catch (error) {
                console.warn(
                    '[TT] prepareHtmlForEmail failed, using raw editor HTML',
                    error
                );
                preparedHtml = rawHtml;
            }

            const preparedImgCount =
                (preparedHtml.match(/<img\b/gi) || []).length;

            const imagesWereDropped =
                preparedImgCount < rawImgCount;

            if (imagesWereDropped) {
                console.warn(
                    '[TT] IMAGES DROPPED by prepareHtmlForEmail -> falling back to raw',
                    {
                        rawImgCount,
                        preparedImgCount,
                    }
                );
            }

            const finalHtml =
                imagesWereDropped
                    ? rawHtml
                    : preparedHtml;

            let sanitizedHtml =
                sanitizeKixPlaceholderTextStyles(finalHtml);

            if (isJobContext()) {
                sanitizedHtml =
                    sanitizeJobVariableTextStyles(sanitizedHtml);
            }

            return isEmptyEditorValue(sanitizedHtml)
                ? ''
                : sanitizedHtml;
        };

        mountElement.innerHTML = '';

        this.accessibilityLayer = createEditorAccessibilityLayer(
            this.state.editorId,
            () => {
                return TiptapEditorService.getInstance().getActiveEditor() || this.editor;
            },
        );
        if (this.accessibilityLayer) {
            mountElement.appendChild(this.accessibilityLayer.hint);
            document.body.appendChild(this.accessibilityLayer.dialog);
        }

        const wrapper = createWrapper();
        const tableBubbleMenu = document.createElement('div');

        const repairedInitial = repairImageSrcFromDataAttr(this.value);
        const compactedInitial = compactQuotedReplyHtml(repairedInitial);
        const initialContent: string = normalizeForTiptap(compactedInitial);

        const createEditor = (content: string, _tag: string): any =>
            new Tiptap.Editor({
                element: wrapper,
                enableContentCheck: false,
                extensions: [
                    Tiptap.StarterKit.configure({ bold: false, paragraph: false }),
                    Tiptap.TextStyle,
                    Tiptap.Color,
                    Tiptap.Underline,
                    Tiptap.Link.configure({
                        openOnClick: true,
                        autolink: true,
                        linkOnPaste: true,
                        HTMLAttributes: {
                            rel: 'noopener noreferrer',
                            target: '_blank',
                            class: 'custom-link-class',
                        },
                    }),
                    Tiptap.Placeholder.configure({
                        placeholder: 'Start writing your ticket...',
                    }),
                    Tiptap.Table.configure({
                        resizable: true,
                        allowTableCellSelection: true,
                    }),
                    Tiptap.TableRow,
                    Tiptap.TableCell,
                    Tiptap.TableHeader,
                    Tiptap.Mention.configure({
                        HTMLAttributes: { class: 'text-suggestion' },
                        suggestion: {
                            char: TextmodulePlugin.TRIGGER,
                            startOfLine: false,
                            findSuggestionMatch: findTextmoduleSuggestionMatch,
                            items: ({ query }) => TextmodulePlugin.fetchSuggestions(query),
                            render: () => createMentionPopup(),
                            command: async ({ editor, range, props }): Promise<void> => {
                                let resolvedContent: string;

                                try {
                                    resolvedContent = await TextmodulePlugin.prepareTextContent(props);
                                } catch {
                                    return;
                                }

                                const safeContent = sanitizeTextmoduleHtml(resolvedContent);

                                try {
                                    editor
                                        .chain()
                                        .focus()
                                        .deleteRange(range)
                                        .command(({ tr }) => {
                                            tr.setStoredMarks(null);
                                            return true;
                                        })
                                        .insertContent(safeContent)
                                        .run();

                                    setTimeout(() => {
                                        try {
                                            const ed = comp.editor;
                                            if (ed) {
                                                (ed as any).__kixSyncLastTypographyFromSelection?.();
                                            }
                                        } catch {
                                            // noop
                                        }
                                    }, 0);
                                } catch {
                                    // noop
                                }
                            },
                        },
                    }),
                    Tiptap.ResizableImage,
                    Tiptap.Highlight.configure({ multicolor: true }),
                    Tiptap.TextAlign.configure({ types: ['heading', 'paragraph'] }),
                    Tiptap.CustomParagraph,
                    Tiptap.Bold,
                    Tiptap.Subscript,
                    Tiptap.Superscript,
                ],
                content: content || '<p></p>',
                editable: !comp.readOnly,
                editorProps: {
                    transformPastedHTML: (html: string): string =>
                        sanitizeKixPlaceholderTextStyles(html),

                    attributes: {
                        class: 'tiptap-editor-body',
                        style: 'overflow-x: scroll;',
                        role: 'textbox',
                        'aria-label': 'Rich text editor',
                        'aria-multiline': 'true',
                        'aria-labelledby': `${this.input.labelId}`,
                        // tslint:disable:max-line-length
                        'aria-describedby': `${this.input.labelId}-error ${this.input.labelId}-field-description ${this.state.editorId}-accessibility-help-hint`,
                        'aria-details': `${this.input.labelId}-description`,
                        'aria-invalid': this.input.invalid ? 'true' : 'false'
                    },

                    handleKeyDown(view: any, event: KeyboardEvent): boolean {

                        const { state } = view;

                        if (event.key === 'Enter') {
                            const inside = !!state.selection.$from?.parent?.isTextblock;
                            if (!inside) {
                                moveIntoNewParagraph(comp.editor);
                                applyLastUsedMarks(comp.editor);
                                event.preventDefault();
                                return true;
                            }
                        }

                        if (event.key === 'Enter') {
                            const { selection } = state;
                            const marks = state.storedMarks || selection.$from.marks();

                            setTimeout((): void => {
                                const newPos = comp.editor.state.selection.$from;
                                const currentNode = newPos.parent;
                                const replyContext = hasQuotedContent(comp.editor);

                                if (currentNode.type.name === 'paragraph') {
                                    const chain = comp.editor.chain().focus();

                                    let appliedBold = false;
                                    let appliedItalic = false;
                                    let appliedUnderline = false;
                                    let appliedStrike = false;
                                    let appliedHighlight = false;
                                    let appliedFont = false;
                                    let appliedSize = false;
                                    let appliedColor = false;

                                    const ms = toMarkArray(marks);
                                    const explicitStoredTextStyle = findTextStyleMark(state.storedMarks || []);
                                    const explicitStoredHasColor =
                                        !!explicitStoredTextStyle &&
                                        hasOwnAttr(explicitStoredTextStyle.attrs || {}, 'color');

                                    for (const mark of ms) {
                                        if (mark.type.name === 'bold') {
                                            chain.setMark('bold');
                                            appliedBold = true;
                                        }

                                        if (mark.type.name === 'italic') {
                                            chain.setMark('italic');
                                            appliedItalic = true;
                                        }

                                        if (mark.type.name === 'underline') {
                                            chain.setMark('underline');
                                            appliedUnderline = true;
                                        }

                                        if (mark.type.name === 'strike') {
                                            chain.setMark('strike');
                                            appliedStrike = true;
                                        }

                                        if (mark.type.name === 'highlight') {
                                            const c = mark.attrs?.color;

                                            if (c && comp.editor.storage.__highlightClearedByUser !== true) {
                                                chain.setHighlight({ color: c });
                                                appliedHighlight = true;
                                            }
                                        }

                                        if (mark.type.name === 'textStyle') {
                                            if (mark.attrs?.fontFamily) {
                                                chain.setFontFamily(mark.attrs.fontFamily);
                                                appliedFont = true;
                                            }
                                            if (mark.attrs?.fontSize) {
                                                chain.setFontSize(mark.attrs.fontSize);
                                                appliedSize = true;
                                            }

                                            if (
                                                explicitStoredHasColor &&
                                                mark.attrs &&
                                                hasOwnAttr(mark.attrs, 'color')
                                            ) {
                                                if (
                                                    mark.attrs.color &&
                                                    (!replyContext || comp.editor.storage.__userSetColor)
                                                ) {
                                                    chain.setColor(mark.attrs.color);
                                                    appliedColor = true;
                                                }
                                            }
                                        }
                                    }

                                    if (!appliedBold && comp.editor.storage.lastBold) {
                                        chain.setMark('bold');
                                    }
                                    if (!appliedItalic && comp.editor.storage.lastItalic) {
                                        chain.setMark('italic');
                                    }
                                    if (!appliedUnderline && comp.editor.storage.lastUnderline) {
                                        chain.setMark('underline');
                                    }
                                    if (!appliedStrike && comp.editor.storage.lastStrike) {
                                        chain.setMark('strike');
                                    }
                                    if (!appliedFont && comp.editor.storage.lastFontFamily) {
                                        chain.setFontFamily(comp.editor.storage.lastFontFamily);
                                    }
                                    if (!appliedSize && comp.editor.storage.lastFontSize) {
                                        chain.setFontSize(comp.editor.storage.lastFontSize);
                                    }
                                    if (
                                        !appliedColor &&
                                        comp.editor.storage.lastFontColor &&
                                        (!replyContext || comp.editor.storage.__userSetColor)
                                    ) {
                                        chain.setColor(comp.editor.storage.lastFontColor);
                                    }

                                    chain.run();
                                }
                            }, 0);

                            return false;
                        }

                        return false;
                    },

                    handleDrop(view: any, event: DragEvent): boolean {
                        const fileList = event.dataTransfer?.files || null;
                        const file = fileList && fileList.length ? fileList.item(0) : null;

                        if (file && file.type.startsWith('image/')) {
                            const reader = new FileReader();
                            reader.onload = (): void => {
                                const src = reader.result as string;
                                const node = view.state.schema.nodes.resizableImage.create({
                                    src,
                                    width: 300,
                                    isGif: file.type === 'image/gif',
                                });
                                view.dispatch(view.state.tr.replaceSelectionWith(node));
                            };
                            reader.readAsDataURL(file);
                            event.preventDefault();
                            return true;
                        }

                        return false;
                    },

                    handlePaste(view: any, event: ClipboardEvent): boolean {
                        const cd = event.clipboardData || null;
                        const list = cd?.items;
                        const html = cd?.getData('text/html') || '';

                        if (html && /<table[\s>]/i.test(html)) {
                            return false;
                        }

                        if (list && list.length) {
                            const items: DataTransferItem[] = Array.from(list);

                            for (const item of items) {
                                if (item.kind === 'file' && item.type.startsWith('image/')) {
                                    const file = item.getAsFile();
                                    if (!file) continue;

                                    const reader = new FileReader();
                                    reader.onload = (): void => {
                                        const src = reader.result as string;
                                        const node = view.state.schema.nodes.resizableImage.create({
                                            src,
                                            width: 300,
                                            align: 'left',
                                            isGif: file.type === 'image/gif',
                                        });
                                        view.dispatch(view.state.tr.replaceSelectionWith(node));
                                    };
                                    reader.readAsDataURL(file);
                                    event.preventDefault();
                                    return true;
                                }
                            }
                        }

                        if (html && html.includes('<img')) {
                            event.preventDefault();

                            void (async (): Promise<void> => {
                                try {
                                    const rewrittenHtml = await inlineAllExternalImagesInHtml(html);
                                    const safe = normalizeForTiptap(rewrittenHtml);
                                    comp.editor.chain().focus().insertContent(safe).run();
                                } catch {
                                    try {
                                        const safe = normalizeForTiptap(html);
                                        comp.editor.chain().focus().insertContent(safe).run();
                                    } catch {
                                        const textFallback = cd?.getData('text/plain') || '';
                                        if (textFallback) {
                                            view.dispatch(view.state.tr.insertText(textFallback));
                                        }
                                    }
                                }
                            })();

                            return true;
                        }

                        const text = cd?.getData('text/plain')?.trim() || '';
                        if (text && isLikelyImageUrl(text)) {
                            event.preventDefault();

                            void (async (): Promise<void> => {
                                try {
                                    const dataUrl = await fetchAsDataURL(text);
                                    const node = view.state.schema.nodes.resizableImage.create({
                                        src: dataUrl,
                                        width: 500,
                                        align: 'left',
                                        isGif: /\.gif(\?.*)?$/i.test(text),
                                    });
                                    view.dispatch(view.state.tr.replaceSelectionWith(node));
                                } catch {
                                    view.dispatch(view.state.tr.insertText(text));
                                }
                            })();

                            return true;
                        }

                        return false;
                    },

                    handleDOMEvents: {
                        beforeinput: (view: any, ev: Event): boolean => {
                            const inputEvent = ev as InputEvent;

                            if (
                                view.composing ||
                                inputEvent.isComposing ||
                                inputEvent.inputType === 'insertCompositionText' ||
                                inputEvent.inputType === 'insertFromComposition'
                            ) {
                                return false;
                            }

                            const { state } = comp.editor;
                            const $from = state.selection.$from;
                            const isTB = !!$from?.parent?.isTextblock;

                            if (!isTB) return false;

                            const marks = state.storedMarks || $from.marks();
                            const tsMark = toMarkArray(marks).find(
                                (m: any) => m.type?.name === 'textStyle',
                            );
                            const hasExplicitTS =
                                !!tsMark &&
                                !!(
                                    tsMark.attrs?.fontFamily ||
                                    tsMark.attrs?.fontSize ||
                                    tsMark.attrs?.color
                                );

                            if (hasExplicitTS) return false;

                            const isEmptyBlock =
                                $from.parent?.isTextblock && $from.parent.content.size === 0;
                            if (!isEmptyBlock) return false;

                            applyLastUsedMarks(comp.editor);
                            return false;
                        },

                        mousemove: (view: any, ev: MouseEvent): boolean => {
                            if (!view?.dom || !ev?.target) {
                                return false;
                            }

                            const target = ev.target as HTMLElement;
                            const anchor = target.closest?.('a[href]') as HTMLAnchorElement | null;

                            if (!anchor || !view.dom.contains(anchor)) {
                                requestHideLinkHoverPopup(220);
                                return false;
                            }

                            if (linkHoverRaf) {
                                return false;
                            }

                            linkHoverRaf = window.requestAnimationFrame(() => {
                                linkHoverRaf = null;

                                const range = findLinkRangeFromDomAnchor(view, anchor);

                                if (!range) {
                                    requestHideLinkHoverPopup(220);
                                    return;
                                }

                                showLinkHoverPopup({
                                    rect: anchor.getBoundingClientRect(),
                                    href: range.href,
                                    onRemove: (): void => {
                                        try {
                                            const linkMark = view.state.schema.marks.link;

                                            if (!linkMark) {
                                                return;
                                            }

                                            let transaction = view.state.tr;
                                            let changed = false;

                                            view.state.doc.nodesBetween(
                                                range.from,
                                                range.to,
                                                (node: any, pos: number): void => {
                                                    if (!node?.isText) {
                                                        return;
                                                    }

                                                    const hasSameLink = (node.marks || []).some((mark: any) => {
                                                        const href = (mark.attrs?.href || '').trim();
                                                        return mark.type === linkMark && href === range.href;
                                                    });

                                                    if (!hasSameLink) {
                                                        return;
                                                    }

                                                    transaction = transaction.removeMark(
                                                        pos,
                                                        pos + node.nodeSize,
                                                        linkMark,
                                                    );
                                                    changed = true;
                                                },
                                            );

                                            if (changed) {
                                                view.dispatch(transaction);
                                                moveCursorAfterRemovedLink(comp.editor, range.to);
                                            } else {
                                                view.focus();
                                            }
                                        } catch {
                                            // noop
                                        } finally {
                                            hideLinkHoverPopup();
                                        }
                                    },
                                    onRequestClose: (): void => requestHideLinkHoverPopup(220),
                                });
                            });

                            return false;
                        },

                        mouseleave: (): boolean => {
                            requestHideLinkHoverPopup(220);
                            return false;
                        },

                        blur: (): boolean => {
                            hideLinkHoverPopup();
                            return false;
                        },
                    },

                    handleTextInput(_view: any, _from: number, _to: number, text: string): boolean {
                        if (!inTextblock(comp.editor)) {
                            moveIntoNewParagraph(comp.editor);
                            applyLastUsedMarks(comp.editor);

                            const chain: any = comp.editor.chain().focus();
                            if (typeof chain.insertText === 'function') {
                                chain.insertText(text).run();
                            } else {
                                chain.insertContent({ type: 'text', text }).run();
                            }

                            return true;
                        }

                        return false;
                    },
                },

                onUpdate: ({ editor }): void => {
                    updateQuotedReplyClass(editor);

                    comp._lastLocalEditorUpdateAt = Date.now();

                    const preparedHtml = getPreparedEditorHtml();

                    comp._lastEmittedValue = preparedHtml;
                    (comp as any).emit('valueChanged', preparedHtml);
                },

                onFocus: ({ editor, event }): void => {
                    TiptapEditorService.getInstance().setActiveEditor(editor);
                },
            });

        try {
            this.editor = createEditor(initialContent, 'E1');
        } catch {
            const strippedOnce = stripCkWrapperEverywhere(this.value);
            const compactedFallback = compactQuotedReplyHtml(strippedOnce);
            const fixed = normalizeForTiptap(compactedFallback);
            this.editor = createEditor(fixed, 'E2');
        }

        removeEmptyQuotedParagraphs(this.editor);
        updateQuotedReplyClass(this.editor);

        this.editor.storage.lastFontColor = null;
        this.editor.storage.__userSetColor = false;

        this.tableBubbleMenu = createTableBubbleMenu(this.editor, tableBubbleMenu);

        Tiptap.Editor.prototype.getValue = (): any => {
            return getPreparedEditorHtml();
        };

        Tiptap.Editor.prototype.addFocusListener = (listener: (value: string) => null): void => {
            comp.focusListener.push(listener);
        };

        Tiptap.Editor.prototype.addChangeListener = (listener: () => null): void => {
            comp.changeListener.push(listener);
        };

        Tiptap.Editor.prototype.disableFocusListener = comp.disableFocusListener;

        this.editor.addChangeListener(() => {
            if (this.changeTimeout) {
                clearTimeout(this.changeTimeout);
            } else {
                EventService.getInstance().publish(FormEvent.BLOCK, true);
            }

            this.changeTimeout = setTimeout(() => {
                if (!(this as any).isDestroyed()) {
                    const value = this.editor.getValue();
                    this._lastEmittedValue = value;
                    (this as any).emit('valueChanged', value);
                    EventService.getInstance().publish(FormEvent.BLOCK, false);
                }
                this.changeTimeout = null;
            }, this.editorTimeout);

            return null;
        });

        this.editor.addFocusListener(this.focusLostFallback.bind(this));

        const editor = this.editor;
        TiptapEditorService.getInstance().setActiveEditor(editor);

        const defaultFontFamily = 'Arial';
        const defaultFontSize = '14';

        (editor as any).__kixSyncLastTypographyFromSelection = (): void =>
            syncLastTypographyFromSelection(editor, defaultFontFamily, defaultFontSize);

        editor.on('transaction', ({ editor: ed, transaction }: any): void => {
            updateQuotedReplyClass(ed);

            const { state } = ed;
            const $from = state.selection.$from;
            const replyContext = hasQuotedContent(ed);

            let blockDepth = $from.depth;
            while (blockDepth > 0 && !$from.node(blockDepth).isBlock) {
                blockDepth--;
            }

            const blockNode = $from.node(blockDepth);
            const parentNode = blockDepth > 0 ? $from.node(blockDepth - 1) : null;
            const indexInParent = parentNode ? $from.index(blockDepth - 1) : 0;

            const prevSibling =
                parentNode && indexInParent > 0 ? parentNode.child(indexInParent - 1) : null;

            const isEmptyTextblock = !!blockNode?.isTextblock && blockNode.content.size === 0;

            const justAfterTableEmptyPara =
                isEmptyTextblock && !!prevSibling && prevSibling.type?.name === 'table';

            if (justAfterTableEmptyPara && prevSibling) {
                try {
                    let lastTextNode: any = null;

                    (prevSibling as any).descendants((node: any) => {
                        if (node.isText && node.marks && node.marks.length) {
                            lastTextNode = node;
                        }
                    });

                    if (lastTextNode) {
                        const marks = lastTextNode.marks || [];

                        ed.storage.lastBold = false;
                        ed.storage.lastItalic = false;
                        ed.storage.lastUnderline = false;
                        ed.storage.lastStrike = false;
                        ed.storage.lastHighlightColor = null;
                        ed.storage.lastFontFamily = null;
                        ed.storage.lastFontSize = null;
                        ed.storage.lastFontColor = ed.storage.__userSetColor
                            ? ed.storage.lastFontColor ?? null
                            : null;

                        for (const mark of marks) {
                            switch (mark.type.name) {
                                case 'bold':
                                    ed.storage.lastBold = true;
                                    break;
                                case 'italic':
                                    ed.storage.lastItalic = true;
                                    break;
                                case 'underline':
                                    ed.storage.lastUnderline = true;
                                    break;
                                case 'strike':
                                    ed.storage.lastStrike = true;
                                    break;
                                case 'highlight':
                                    break;
                                case 'textStyle':
                                    if (mark.attrs?.fontFamily) {
                                        ed.storage.lastFontFamily = mark.attrs.fontFamily;
                                    }
                                    if (mark.attrs?.fontSize) {
                                        ed.storage.lastFontSize = mark.attrs.fontSize;
                                    }
                                    if (
                                        (!hasQuotedContent(ed) || ed.storage.__userSetColor) &&
                                        typeof mark.attrs?.color !== 'undefined'
                                    ) {
                                        ed.storage.lastFontColor = mark.attrs.color ?? null;
                                    }
                                    break;
                                default:
                                    break;
                            }
                        }
                    }
                } catch {
                    // noop
                }
            }

            if (transaction.docChanged && !justAfterTableEmptyPara) {
                const ts = ed.getAttributes('textStyle') || {};

                if (typeof ts.fontFamily !== 'undefined' && ts.fontFamily !== null) {
                    ed.storage.lastFontFamily = ts.fontFamily;
                }
                if (typeof ts.fontSize !== 'undefined' && ts.fontSize !== null) {
                    ed.storage.lastFontSize = ts.fontSize;
                }

                const insideQuotedContent = isSelectionInsideQuotedContent(ed);
                const emptyBlock = isEmptySelectionTextblock(ed.state);

                if (
                    (!replyContext || ed.storage.__userSetColor) &&
                    !insideQuotedContent &&
                    !emptyBlock &&
                    hasOwnAttr(ts, 'color')
                ) {
                    ed.storage.lastFontColor = ts.color ?? null;
                }
            }

            const currentStoredMarks = state.storedMarks || $from.marks();
            const marksArray: any[] = Array.from(currentStoredMarks || []);

            const hasMark = (name: string): boolean =>
                marksArray.some((m) => m.type?.name === name);

            if (hasMark('bold')) {
                ed.storage.lastBold = true;
            } else if (!isEmptyTextblock) {
                ed.storage.lastBold = ed.isActive('bold');
            }

            if (hasMark('italic')) {
                ed.storage.lastItalic = true;
            } else if (!isEmptyTextblock) {
                ed.storage.lastItalic = ed.isActive('italic');
            }
        });

        editor.on('selectionUpdate', (): void => {
            if (editor.view?.composing) {
                return;
            }

            syncHighlightLikeNormalMark(editor);
            syncLastTypographyFromSelection(editor, defaultFontFamily, defaultFontSize);
            applyDefaultsIntoEmptyBlock(editor);
        });

        this.toolbar = createToolbar(this.editor);

        const toolbarControlSelector = [
            'button',
            '[href]',
            'input',
            'select',
            'textarea',
            '[tabindex]',
            '[role="button"]',
            '[role="menuitem"]',
            '.dropdown-item',
            '.tiptap-specialchars-char',
        ].join(', ');

        const toolbarMenuSelector = [
            '[role="menu"]',
            '.dropdown-menu',
            '.image-dropdown-menu',
            '.tiptap-color-dropdown-menu',
            '.tiptap-specialchars-menu',
        ].join(', ');

        const getToolbarElements = (): HTMLElement[] =>
            Array.from(
                this.toolbar.querySelectorAll<HTMLElement>(toolbarControlSelector)
            ).filter((element) => {
                if (element instanceof HTMLInputElement) {
                    return !['hidden', 'file', 'color'].includes(element.type);
                }

                return true;
            });

        const isAvailable = (element: HTMLElement): boolean => {
            if (
                element.hasAttribute('disabled') ||
                element.getAttribute('aria-disabled') === 'true'
            ) {
                return false;
            }

            const style = window.getComputedStyle(element);

            return style.display !== 'none' &&
                style.visibility !== 'hidden' &&
                element.getClientRects().length > 0;
        };

        const getToolbarItems = (): HTMLElement[] =>
            getToolbarElements().filter((element) =>
                !element.closest(toolbarMenuSelector) && isAvailable(element)
            );

        const getMenuItems = (menu: HTMLElement): HTMLElement[] =>
            getToolbarElements().filter((element) =>
                menu.contains(element) && isAvailable(element)
            );

        const resetToolbarFocus = (): void => {
            getToolbarElements().forEach((element) => {
                element.tabIndex = -1;
            });
        };

        const focusElement = (element?: HTMLElement): void => {
            if (!element) {
                return;
            }

            resetToolbarFocus();
            element.tabIndex = 0;
            element.focus();
        };

        const hideOpenMenus = (): void => {
            this.toolbar
                .querySelectorAll<HTMLElement>(toolbarMenuSelector)
                .forEach((menu) => {
                    menu.style.display = 'none';
                });

            this.toolbar
                .querySelectorAll<HTMLElement>('[aria-expanded="true"]')
                .forEach((element) => {
                    element.setAttribute('aria-expanded', 'false');
                    element.classList.remove('is-active');
                });
        };

        const leaveToolbar = (): void => {
            hideOpenMenus();
            resetToolbarFocus();
            this.editor?.commands?.focus?.();
        };

        const getControl = (target: EventTarget | null): HTMLElement | null => {
            if (!(target instanceof HTMLElement)) {
                return null;
            }

            const control = target.closest(toolbarControlSelector) as HTMLElement | null;

            return control && this.toolbar.contains(control) ? control : null;
        };

        const getAssociatedMenu = (control: HTMLElement): HTMLElement | null => {
            const nestedMenu = control.querySelector<HTMLElement>(toolbarMenuSelector);
            if (nestedMenu) {
                return nestedMenu;
            }

            const parent = control.parentElement;
            if (!parent || parent === this.toolbar) {
                return null;
            }

            return parent.querySelector<HTMLElement>(toolbarMenuSelector);
        };

        const getGridWidth = (value: string): number => {
            if (!value?.length) return 1;
            const repeatMatch = value.match(/repeat\(\s*(\d+)/i);
            if (repeatMatch) {
                return Number(repeatMatch[1]);
            }
            const params = value.trim().split(/\s+/);

            return params.length > 0 && params[0] !== '' ? params.length : 1;
        };

        const mapToolbarItemsToGroups = (menu: HTMLElement, items: HTMLElement[]): Map<number, HTMLElement[]> => {
            if (!menu || !items?.length) throw new Error('Toolbar menu or items are missing!');
            const mapedItemRows: Map<number, HTMLElement[]> = new Map<number, HTMLElement[]>();
            if (items.every((item: HTMLElement) => item.parentElement === menu)) {
                mapedItemRows.set(0, items);
                return mapedItemRows;
            }
            let groupIndex = 0;
            let currentParent: HTMLElement = menu;
            items.forEach((item: HTMLElement) => {
                if (item.parentElement !== currentParent) {
                    currentParent = item.parentElement;
                    if (mapedItemRows.has(groupIndex)) {
                        groupIndex++;
                    }
                }
                if (currentParent === menu) {
                    mapedItemRows.set(groupIndex, [item]);
                } else {
                    if (mapedItemRows.has(groupIndex)) {
                        const groupItems = mapedItemRows.get(groupIndex);
                        groupItems.push(item);
                    } else {
                        mapedItemRows.set(groupIndex, [item]);
                    }
                }
            });
            return mapedItemRows;
        };

        const getGroupLengthOfItem = (itemsMap: Map<number, HTMLElement[]>, item: HTMLElement): number => {
            let length = 0;
            itemsMap.forEach((items, key) => {
                if (items.some((i) => i === item)) {
                    length = items.length;
                }
            });
            return length;
        };

        const getGroupIndexOfItem = (itemsMap: Map<number, HTMLElement[]>, item: HTMLElement): number => {
            let index = -1;
            itemsMap.forEach((items, key) => {
                if (items.some((i) => i === item)) {
                    index = key;
                }
            });
            return index;
        };

        const getIndexOfItemInGroup = (itemsMap: Map<number, HTMLElement[]>, item: HTMLElement): number => {
            let gIndex = -1;
            itemsMap.forEach((items, key) => {
                const index = items.findIndex((i) => i === item);
                if (index !== -1) gIndex = index;
            });
            return gIndex;
        };

        const getAdditionValue = (
            itemsMap: Map<number, HTMLElement[]>,
            item: HTMLElement, isAddition: boolean
        ): number => {
            const itemIndexInGroup = getIndexOfItemInGroup(itemsMap, item);
            const groupIndexOfItem = getGroupIndexOfItem(itemsMap, item);
            if (itemIndexInGroup === -1 || groupIndexOfItem === -1) return 0;
            const numOfColumns = getGridWidth(item.parentElement.style.getPropertyValue('grid-template-columns'));
            const potentialIndex = isAddition ? itemIndexInGroup + numOfColumns : itemIndexInGroup - numOfColumns;
            const groupLengthOfItem = getGroupLengthOfItem(itemsMap, item);
            if (isAddition) {
                if (potentialIndex > groupLengthOfItem) {
                    const difference = potentialIndex - groupLengthOfItem;
                    const nextGroupLength = groupIndexOfItem + 1 > itemsMap.size ?
                        itemsMap.get(0).length : itemsMap.get(groupIndexOfItem + 1).length;
                    if (difference > nextGroupLength) {
                        return (groupLengthOfItem - itemIndexInGroup - 1) + nextGroupLength;
                    } else {
                        return groupLengthOfItem % numOfColumns;
                    }
                } else {
                    return numOfColumns;
                }
            } else {
                if (potentialIndex < 0) {
                    const difference = potentialIndex * -1;
                    const nextGroupIndex = groupIndexOfItem - 1 < 0 ? itemsMap.size - 1 : groupIndexOfItem - 1;
                    const previousGroupLength = itemsMap.get(nextGroupIndex).length;
                    if (difference >= previousGroupLength) {
                        return itemIndexInGroup + 1;
                    } else {
                        const previousGroupMenu = itemsMap.get(nextGroupIndex)[0].parentElement;
                        const previousGroupNumOfColumns = getGridWidth(
                            previousGroupMenu.style.getPropertyValue('grid-template-columns')
                        );
                        const numOfItemsInTheLastRowOfPreviousGroup = previousGroupLength % previousGroupNumOfColumns;
                        return Math.abs(
                            numOfColumns - (previousGroupNumOfColumns - numOfItemsInTheLastRowOfPreviousGroup)
                        );
                    }
                } else {
                    return numOfColumns;
                }
            }
        };

        resetToolbarFocus();

        const toolbarShortcuts = 'Alt+1';
        this.toolbar.setAttribute('aria-keyshortcuts', toolbarShortcuts);
        this.editor.view.dom.setAttribute('aria-keyshortcuts', toolbarShortcuts);

        this.toolbarShortcutHandler = (event: KeyboardEvent): void => {
            const isToolbarShortcut =
                event.altKey &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.shiftKey &&
                event.code === 'Digit1';

            if (isToolbarShortcut) {
                const firstItem = getToolbarItems()[0];
                if (!firstItem) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                focusElement(firstItem);
            }
        };

        this.editor.view.dom.addEventListener('keydown', this.toolbarShortcutHandler);
        this.toolbar.addEventListener('keydown', this.toolbarShortcutHandler);

        this.toolbarKeydownHandler = (event: KeyboardEvent): void => {
            const currentControl = getControl(event.target);
            if (!currentControl) {
                return;
            }

            if (event.key === 'Tab' || event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                leaveToolbar();
                return;
            }

            const menu = currentControl.closest(toolbarMenuSelector) as HTMLElement | null;
            if (menu) {
                const items = getMenuItems(menu);
                const itemsMap = mapToolbarItemsToGroups(menu, items);
                const currentIndex = items.indexOf(currentControl);

                if (currentIndex === -1) {
                    return;
                }

                let nextIndex: number | null = null;

                if (event.key === 'ArrowRight') {
                    nextIndex = (currentIndex + 1) % items.length;
                } else if (event.key === 'ArrowDown') {
                    const additionValue = getAdditionValue(itemsMap, items[currentIndex], true);
                    nextIndex = (currentIndex + additionValue + items.length) % items.length;
                } else if (event.key === 'ArrowUp') {
                    const additionValue = getAdditionValue(itemsMap, items[currentIndex], false);
                    nextIndex = (currentIndex - additionValue + items.length) % items.length;
                } else if (event.key === 'ArrowLeft') {
                    nextIndex = (currentIndex - 1 + items.length) % items.length;
                } else if (event.key === 'Home') {
                    nextIndex = 0;
                } else if (event.key === 'End') {
                    nextIndex = items.length - 1;
                } else if (
                    (event.key === 'Enter' || event.key === ' ') &&
                    !currentControl.matches('button, a[href], input, select, textarea')
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                    currentControl.click();
                    return;
                } else {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                focusElement(items[nextIndex]);
                return;
            }

            if (
                event.key === 'ArrowDown' ||
                event.key === 'ArrowUp' ||
                event.key === 'Enter' ||
                event.key === ' '
            ) {
                const associatedMenu = getAssociatedMenu(currentControl);

                if (associatedMenu) {
                    event.preventDefault();
                    event.stopPropagation();

                    if (window.getComputedStyle(associatedMenu).display === 'none') {
                        currentControl.click();
                    }

                    const items = getMenuItems(associatedMenu);
                    focusElement(event.key === 'ArrowUp' ? items[items.length - 1] : items[0]);
                    return;
                }

                if (
                    (event.key === 'Enter' || event.key === ' ') &&
                    !currentControl.matches('button, a[href], input, select, textarea')
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                    currentControl.click();
                    return;
                }
            }

            const items = getToolbarItems();
            const currentIndex = items.indexOf(currentControl);
            if (currentIndex === -1) {
                return;
            }

            let nextIndex: number | null = null;

            if (event.key === 'ArrowRight') {
                nextIndex = (currentIndex + 1) % items.length;
            } else if (event.key === 'ArrowLeft') {
                nextIndex = (currentIndex - 1 + items.length) % items.length;
            } else if (event.key === 'Home') {
                nextIndex = 0;
            } else if (event.key === 'End') {
                nextIndex = items.length - 1;
            }

            if (nextIndex !== null) {
                event.preventDefault();
                event.stopPropagation();
                focusElement(items[nextIndex]);
            }
        };

        this.toolbar.addEventListener('keydown', this.toolbarKeydownHandler);

        this.toolbarFocusOutHandler = (event: FocusEvent): void => {
            const nextTarget = event.relatedTarget as Node | null;

            if (!nextTarget || !this.toolbar.contains(nextTarget)) {
                hideOpenMenus();
                resetToolbarFocus();
            }
        };

        this.toolbar.addEventListener('focusout', this.toolbarFocusOutHandler);

        mountElement.appendChild(this.toolbar);
        mountElement.appendChild(this.tableBubbleMenu);
        mountElement.appendChild(wrapper);

        installEmptyDocDefaultReset(editor, this.toolbar);

        const saveRaw = (): void => {
            if (!this.editor) return;
            try {
                void this.editor.getHTML();
            } catch {
                // noop
            }
        };

        const onVisChange = (): void => {
            if (document.visibilityState === 'hidden') saveRaw();
        };

        const onBeforeUnload = (): void => {
            saveRaw();
        };

        document.addEventListener('visibilitychange', onVisChange);
        window.addEventListener('beforeunload', onBeforeUnload);

        this._onVisChange = onVisChange;
        this._onBeforeUnload = onBeforeUnload;
        this._saveRaw = saveRaw;

        this.editorContentElement = (this as any).getEl()?.querySelector('[contenteditable]');
    }

    private focusLostFallback(): any {
        if (!(this as any).isDestroyed() && this.editor?.isFocusListenerEnabled()) {
            const editorValue = this.editor.getValue();
            (this as any).emit('focusLost', editorValue);
        }
    }

    public disableFocusListener(disableTimeout: number = 1000): void {
        this.focusListenerEnabled = false;
        setTimeout(() => {
            this.focusListenerEnabled = true;
        }, disableTimeout);
    }

    public onDestroy(): void {
        hideLinkHoverPopup();

        if (linkHoverRaf) {
            window.cancelAnimationFrame(linkHoverRaf);
            linkHoverRaf = null;
        }

        if (this._onVisChange) {
            document.removeEventListener('visibilitychange', this._onVisChange);
            this._onVisChange = undefined;
        }

        if (this._onBeforeUnload) {
            window.removeEventListener('beforeunload', this._onBeforeUnload);
            this._onBeforeUnload = undefined;
        }

        if (this.accessibilityLayer) {
            this.accessibilityLayer.destroy();
            this.accessibilityLayer = undefined;
        }

        if (this.toolbarShortcutHandler) {
            this.editor?.view?.dom?.removeEventListener(
                'keydown',
                this.toolbarShortcutHandler
            );
            this.toolbar?.removeEventListener(
                'keydown',
                this.toolbarShortcutHandler
            );
            this.toolbarShortcutHandler = undefined;
        }

        if (this.toolbarKeydownHandler && this.toolbar) {
            this.toolbar.removeEventListener('keydown', this.toolbarKeydownHandler);
            this.toolbarKeydownHandler = undefined;
        }

        if (this.toolbarFocusOutHandler && this.toolbar) {
            this.toolbar.removeEventListener('focusout', this.toolbarFocusOutHandler);
            this.toolbarFocusOutHandler = undefined;
        }

        if (
            this.tableBubbleMenu &&
            typeof (this.tableBubbleMenu as any)._destroyTableBubble === 'function'
        ) {
            try {
                (this.tableBubbleMenu as any)._destroyTableBubble();
            } catch {
                // noop
            }
        }

        if (this.editor) {
            try {
                void this.editor.getHTML().length;
            } catch {
                // noop
            }

            this.editor.destroy();
            this.editor = null;
        }

        this.tableBubbleMenu = undefined;
    }
}

export default Component;