/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

const quotedReplySelector = [
    'blockquote',
    '.gmail_quote',
    '.moz-cite-prefix',
    '[data-kix-quoted="true"]',
    '[data-quoted="true"]',
].join(',');

export function hasLegacyQuotedReplyText(text: string): boolean {
    return (
        /\bwrote\s+\d{1,2}\/\d{1,2}\/\d{4}/i.test(text) ||
        /\bwrote\s+\d{4}-\d{2}-\d{2}/i.test(text) ||
        /Classification:\s*Internal/i.test(text)
    );
}

function isEmptyOrBreakOnlyElement(el: Element): boolean {
    const text = (el.textContent || '').replace(/\u00a0/g, '').trim();
    if (text) return false;

    return Array.from(el.childNodes).every((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            return !(node.textContent || '').replace(/\u00a0/g, '').trim();
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            return false;
        }

        const child = node as Element;
        const tag = child.tagName.toLowerCase();

        if (tag === 'br') return true;

        if (['span', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'mark'].includes(tag)) {
            return isEmptyOrBreakOnlyElement(child);
        }

        return false;
    });
}

export function compactQuotedReplyHtml(html: string | undefined | null): string {
    if (!html) return '<p></p>';

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const quoteRoots = Array.from(container.querySelectorAll(quotedReplySelector));
        const hasQuoteRoots = quoteRoots.length > 0;

        const targets: Element[] = hasQuoteRoots
            ? quoteRoots
            : hasLegacyQuotedReplyText(container.textContent || '')
                ? [container]
                : [];

        targets.forEach((target) => {
            const paragraphs = Array.from(target.querySelectorAll('p'));

            paragraphs.forEach((p) => {
                if (!hasQuoteRoots && p.closest('table, ul, ol')) {
                    return;
                }

                if (isEmptyOrBreakOnlyElement(p)) {
                    p.remove();
                }
            });
        });

        return container.innerHTML || '<p></p>';
    } catch {
        return html || '<p></p>';
    }
}

export function isEmptyOrBreakOnlyParagraphNode(node: any): boolean {
    if (node?.type?.name !== 'paragraph') return false;

    if (node.content?.size === 0) {
        return true;
    }

    let onlyBreaks = true;

    node.descendants((child: any) => {
        if (child?.type?.name !== 'hardBreak') {
            onlyBreaks = false;
            return false;
        }

        return true;
    });

    return onlyBreaks;
}

export function removeEmptyQuotedParagraphs(ed: any): void {
    try {
        const { state, view } = ed;
        const root = view?.dom as HTMLElement | null;
        const rootText = root?.textContent || '';

        const hasBlockquote = !!root?.querySelector?.(quotedReplySelector);
        const hasLegacyQuoteText = hasLegacyQuotedReplyText(rootText);

        if (!hasBlockquote && !hasLegacyQuoteText) {
            return;
        }

        const ranges: Array<{ from: number; to: number }> = [];

        state.doc.descendants((node: any, pos: number, parent: any) => {
            const isParagraph = node?.type?.name === 'paragraph';
            if (!isParagraph) return true;

            const parentName = parent?.type?.name;
            const isInsideBlockquote = parentName === 'blockquote';
            const isTopLevelLegacyParagraph =
                !hasBlockquote && hasLegacyQuoteText && parentName === 'doc';

            if (!isInsideBlockquote && !isTopLevelLegacyParagraph) {
                return true;
            }

            if (parentName === 'tableCell' || parentName === 'tableHeader') {
                return false;
            }

            if (parent?.childCount <= 1) {
                return false;
            }

            if (isEmptyOrBreakOnlyParagraphNode(node)) {
                ranges.push({
                    from: pos,
                    to: pos + node.nodeSize,
                });
            }

            return false;
        });

        if (!ranges.length) return;

        let tr = state.tr;

        ranges
            .sort((a, b) => b.from - a.from)
            .forEach((range) => {
                tr = tr.delete(range.from, range.to);
            });

        if (tr.docChanged) {
            view.dispatch(tr);
        }
    } catch {
        // noop
    }
}

export function stylesWereLost(raw: string, cleaned: string): boolean {
    const keys = ['font-family', 'font-size', 'color:'];
    return keys.some((k) => raw.includes(k) && !cleaned.includes(k));
}

export function stripCkWrapperEverywhere(html: string | undefined | null): string {
    if (!html) return '<p></p>';

    try {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;

        const all = tmp.querySelectorAll('[class~="ck"][class~="ck-content"]');

        for (let i = 0; i < all.length; i++) {
            const el = all.item(i);
            if (!(el instanceof HTMLElement)) continue;

            el.outerHTML = el.innerHTML || '<p></p>';
        }

        return tmp.innerHTML;
    } catch {
        return html || '<p></p>';
    }
}

export function extractEditorFragment(html: string | undefined | null): string {
    if (!html) return '<p></p>';

    const tmp = document.createElement('div');
    tmp.innerHTML = html;

    const stripped = stripCkWrapperEverywhere(html);
    if (stripped !== html) return stripped;

    const body = tmp.querySelector('body');
    if (body) return (body as HTMLElement).innerHTML;

    return tmp.innerHTML || '<p></p>';
}

export function unwrapNeutralSpans(root: HTMLElement): void {
    const spans = root.querySelectorAll('span');

    for (let i = 0; i < spans.length; i++) {
        const span = spans.item(i) as HTMLElement;
        const attrCount = span.attributes?.length ?? 0;
        const style = span.getAttribute('style')?.trim() || '';

        const hasUsefulStyle =
            /(?:^|;)\s*(font-(family|size)|color|text-decoration|font-weight|font-style|vertical-align)\s*:/i.test(
                style,
            );

        const hasOtherAttrs = Array.from(span.attributes).some(
            (a) => a.name.toLowerCase() !== 'style',
        );

        const isNeutral = attrCount === 0 || (!hasUsefulStyle && !hasOtherAttrs);

        if (isNeutral) {
            const parent = span.parentNode;
            if (!parent) continue;

            while (span.firstChild) {
                parent.insertBefore(span.firstChild, span);
            }

            parent.removeChild(span);
        }
    }
}

export function normalizeForTiptap(html: string | undefined | null): string {
    const fragment = extractEditorFragment(html);
    const tmp = document.createElement('div');
    tmp.innerHTML = (fragment || '').trim();

    unwrapNeutralSpans(tmp);

    const blockTag =
        /^(address|article|aside|blockquote|div|dl|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|ul)$/i;

    let firstMeaningful: ChildNode | null = null;
    const children = Array.from(tmp.childNodes) as ChildNode[];

    for (const n of children) {
        if (n.nodeType === 8) continue;
        if (n.nodeType === 3 && !(n.textContent || '').trim()) continue;

        firstMeaningful = n;
        break;
    }

    const needsWrap =
        !firstMeaningful ||
        firstMeaningful.nodeType === 3 ||
        (firstMeaningful.nodeType === 1 && !blockTag.test((firstMeaningful as Element).tagName));

    if (needsWrap) {
        const p = document.createElement('p');

        while (tmp.firstChild) {
            p.appendChild(tmp.firstChild);
        }

        tmp.appendChild(p);
    }

    unwrapNeutralSpans(tmp);

    return tmp.innerHTML.trim() || '<p></p>';
}

export function normalizeCkeditorTypography(html: string): string {
    if (!html) return html;

    const extractCss = (style: string, prop: string): string | null => {
        const m = style.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i'));
        return m ? m[1].trim() : null;
    };

    const removeCss = (style: string, props: string[]): string => {
        const parts = style
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean)
            .filter((s) => !props.some((p) => new RegExp(`^${p}\\s*:`, 'i').test(s)));

        return parts.join('; ');
    };

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const blocks = Array.from(container.querySelectorAll('p, div, li, td, th'));

        for (const el of blocks) {
            const style = el.getAttribute('style') || '';
            if (!style) continue;

            const fontFamily = extractCss(style, 'font-family');
            const fontSize = extractCss(style, 'font-size');
            const color = extractCss(style, 'color');
            const bg = extractCss(style, 'background-color');

            if (!fontFamily && !fontSize && !color && !bg) continue;

            const spanStyleParts: string[] = [];

            if (fontFamily) spanStyleParts.push(`font-family:${fontFamily.replace(/['"]/g, '')}`);
            if (fontSize) spanStyleParts.push(`font-size:${fontSize}`);
            if (color) spanStyleParts.push(`color:${color}`);
            if (bg) spanStyleParts.push(`background-color:${bg}`);

            if (el.childNodes.length) {
                const span = document.createElement('span');
                span.setAttribute('style', spanStyleParts.join('; '));

                while (el.firstChild) {
                    span.appendChild(el.firstChild);
                }

                el.appendChild(span);
            }

            const cleaned = removeCss(style, ['font-family', 'font-size', 'color', 'background-color']);

            if (cleaned) {
                el.setAttribute('style', cleaned);
            } else {
                el.removeAttribute('style');
            }
        }

        return container.innerHTML;
    } catch {
        return html;
    }
}

export function sanitizeTextmoduleHtml(html: string): string {
    if (!html) return html;

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const tbodies = Array.from(container.querySelectorAll('tbody'));

        for (const tbody of tbodies) {
            const parent = tbody.parentElement;

            if (!parent || parent.tagName.toLowerCase() !== 'table') {
                const table = document.createElement('table');

                while (tbody.firstChild) {
                    table.appendChild(tbody.firstChild);
                }

                tbody.replaceWith(table);
            }
        }

        container.querySelectorAll('tbody').forEach((t) => {
            while (t.firstChild) {
                t.parentElement?.insertBefore(t.firstChild, t);
            }

            t.remove();
        });

        return normalizeForTiptap(container.innerHTML);
    } catch {
        return html;
    }
}

export function countImages(html: string | undefined | null): number {
    if (!html) return 0;
    return (html.match(/<img\b/gi) || []).length;
}

export function imagesWereLost(rawHtml: string, cleanedHtml: string): boolean {
    return countImages(cleanedHtml) < countImages(rawHtml);
}

export function embedImageSrcIntoWrapper(html: string): string {
    if (!html) return html;
    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const wrappers = container.querySelectorAll('span[data-type="resizable-image-wrapper"]');
        wrappers.forEach((wrapper) => {
            const img = wrapper.querySelector('img');
            if (!img) return;

            const src = img.getAttribute('src');
            if (!src) return;

            if (src.trim().startsWith('data:image/')) {
                (wrapper as HTMLElement).removeAttribute('data-kix-img-src');
                return;
            }

            (wrapper as HTMLElement).setAttribute('data-kix-img-src', src);
        });

        return container.innerHTML;
    } catch {
        return html;
    }
}

export function repairImageSrcFromDataAttr(html: string): string {
    if (!html) return html;

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const wrappers = container.querySelectorAll(
            'span[data-type="resizable-image-wrapper"][data-kix-img-src]',
        );

        wrappers.forEach((wrapper) => {
            const storedSrc = (wrapper as HTMLElement).getAttribute('data-kix-img-src');
            if (!storedSrc) return;

            const img = wrapper.querySelector('img');
            if (!img) return;

            const currentSrc = img.getAttribute('src');

            if (!currentSrc || !currentSrc.trim()) {
                img.setAttribute('src', storedSrc);
            }
        });

        return container.innerHTML;
    } catch {
        return html;
    }
}

export function isLikelyImageUrl(url: string): boolean {
    return /^https?:\/\/.+\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(url);
}

export function unwrapImageLinks(container: HTMLElement): void {
    const links = Array.from(container.querySelectorAll('a'));

    for (const a of links) {
        const children = Array.from(a.childNodes).filter((n) => {
            return !(n.nodeType === Node.TEXT_NODE && !(n.textContent || '').trim());
        });

        if (children.length !== 1) continue;

        const only = children[0] as any;

        const isWrapper =
            only?.nodeType === Node.ELEMENT_NODE &&
            typeof only.matches === 'function' &&
            only.matches('span[data-type="resizable-image-wrapper"]');

        const isImg =
            only?.nodeType === Node.ELEMENT_NODE &&
            typeof only.matches === 'function' &&
            only.matches('img');

        if (!isWrapper && !isImg) continue;

        a.replaceWith(only);
    }
}

export async function fetchAsDataURL(url: string, timeoutMs = 8000): Promise<string> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);

    try {
        const res = await fetch(url, { signal: ctrl.signal, mode: 'cors' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const blob = await res.blob();
        const maxBytes = 5 * 1024 * 1024;

        if (blob.size > maxBytes) {
            throw new Error(`Image too large (${blob.size} bytes)`);
        }

        const dataUrl = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = (): void => resolve(String(r.result || ''));
            r.onerror = (): void => reject(new Error('FileReader failed'));
            r.readAsDataURL(blob);
        });

        if (!dataUrl.startsWith('data:image/')) {
            throw new Error('Not an image data URL');
        }

        return dataUrl;
    } finally {
        clearTimeout(t);
    }
}

export async function inlineAllExternalImagesInHtml(html: string): Promise<string> {
    const d = document.createElement('div');
    d.innerHTML = html;

    unwrapImageLinks(d);

    const imgs = Array.from(d.querySelectorAll('img'));

    for (const img of imgs) {
        const src = (img.getAttribute('src') || '').trim();
        if (!src) continue;

        if (isLikelyImageUrl(src)) {
            try {
                const dataUrl = await fetchAsDataURL(src);
                img.setAttribute('src', dataUrl);
            } catch {
                // noop
            }
        }
    }

    return d.innerHTML;
}

export function inTextblock(ed: any): boolean {
    return !!ed?.state?.selection?.$from?.parent?.isTextblock;
}

export function moveIntoNewParagraph(ed: any): void {
    ed.chain().focus().insertContent('<p></p>').run();

    try {
        const pos = ed.state.selection.$to.pos;
        ed.chain().setTextSelection(pos).run();
    } catch {
        // noop
    }
}

export function applyLastUsedMarks(ed: any): void {
    let ch = ed.chain().focus();
    const s = ed.storage || {};

    if (s.lastFontFamily) ch = ch.setFontFamily(s.lastFontFamily);
    if (s.lastFontSize) ch = ch.setFontSize(s.lastFontSize);
    if (s.lastFontColor) ch = ch.setColor(s.lastFontColor);
    if (s.lastBold) ch = ch.setMark('bold');
    if (s.lastItalic) ch = ch.setMark('italic');
    if (s.lastUnderline) ch = ch.setMark('underline');
    if (s.lastStrike) ch = ch.setMark('strike');
    if (s.lastHighlightColor) ch = ch.setHighlight({ color: s.lastHighlightColor });

    ch.run();
}

export function toMarkArray(marks: any): any[] {
    return Array.isArray(marks) ? marks : Array.from(marks || []);
}

export function findTextStyleMark(marks: any): any | null {
    return toMarkArray(marks).find((m: any) => m?.type?.name === 'textStyle') || null;
}

export function hasOwnAttr(obj: any, key: string): boolean {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
}

export function isEmptySelectionTextblock(state: any): boolean {
    const $from = state?.selection?.$from;
    return !!($from?.parent?.isTextblock && $from.parent.content.size === 0);
}

export function isSelectionInsideQuotedContent(ed: any): boolean {
    try {
        const { view, state } = ed;
        const from = state.selection.from;
        const domAtPos = view.domAtPos(from);

        let node = domAtPos?.node as Node | null;
        if (!node) return false;

        if (node.nodeType === Node.TEXT_NODE) {
            node = node.parentNode;
        }

        const el = node instanceof HTMLElement ? node : (node as any)?.parentElement || null;
        if (!el) return false;

        return !!el.closest(quotedReplySelector);
    } catch {
        return false;
    }
}

export function hasQuotedContent(ed: any): boolean {
    try {
        const root = ed?.view?.dom as HTMLElement | null;
        if (!root) return false;

        if (root.querySelector(quotedReplySelector)) {
            return true;
        }

        return hasLegacyQuotedReplyText(root.textContent || '');
    } catch {
        return false;
    }
}

export function isFocusedQuotedReply(ed: any): boolean {
    try {
        return !!ed?.isFocused && hasQuotedContent(ed);
    } catch {
        return false;
    }
}

export function resolveSafeNextColor(ed: any, tsMark: any): string | null {
    const { state } = ed;

    const storedMarks = toMarkArray(state.storedMarks || []);
    const storedTextStyle = findTextStyleMark(storedMarks);

    const insideQuotedContent = isSelectionInsideQuotedContent(ed);
    const emptyTextblock = isEmptySelectionTextblock(state);
    const replyContext = hasQuotedContent(ed);
    const userSetColor = !!ed.storage.__userSetColor;

    const storedHasExplicitColor =
        !!storedTextStyle && hasOwnAttr(storedTextStyle.attrs || {}, 'color');

    if (storedHasExplicitColor) {
        if (!replyContext || userSetColor) {
            return storedTextStyle.attrs.color ?? null;
        }

        return null;
    }

    const selectionHasExplicitColor = !!tsMark && hasOwnAttr(tsMark.attrs || {}, 'color');

    if (!insideQuotedContent && !emptyTextblock && selectionHasExplicitColor) {
        if (!replyContext || userSetColor) {
            return tsMark.attrs.color ?? null;
        }
    }

    if (replyContext && !userSetColor) {
        return null;
    }

    return ed.storage.lastFontColor ?? null;
}

export function shouldWriteColorIntoStoredMarks(ed: any, tsMark: any): boolean {
    const { state } = ed;

    const storedMarks = toMarkArray(state.storedMarks || []);
    const storedTextStyle = findTextStyleMark(storedMarks);

    const storedHasExplicitColor =
        !!storedTextStyle && hasOwnAttr(storedTextStyle.attrs || {}, 'color');

    if (storedHasExplicitColor) {
        return true;
    }

    if (hasQuotedContent(ed) && !ed.storage.__userSetColor) {
        return false;
    }

    const insideQuotedContent = isSelectionInsideQuotedContent(ed);
    const emptyTextblock = isEmptySelectionTextblock(state);
    const selectionHasExplicitColor = !!tsMark && hasOwnAttr(tsMark.attrs || {}, 'color');

    return !insideQuotedContent && !emptyTextblock && selectionHasExplicitColor;
}

export function setPlainTypingDefaults(ed: any): void {
    const { state, view } = ed;
    const wantFamily = 'Arial';
    const wantSize = '14';
    const m = state.schema.marks as any;

    const stored: any[] = [];

    if (m.textStyle) {
        stored.push(m.textStyle.create({ fontFamily: wantFamily, fontSize: wantSize }));
    } else {
        if (m.fontFamily) stored.push(m.fontFamily.create({ fontFamily: wantFamily }));
        if (m.fontSize) stored.push(m.fontSize.create({ fontSize: wantSize }));
    }

    view.dispatch(state.tr.setStoredMarks(stored));

    ed.storage.lastFontFamily = wantFamily;
    ed.storage.lastFontSize = wantSize;
    ed.storage.lastFontColor = null;
    ed.storage.lastHighlightColor = null;
    ed.storage.lastBold = false;
    ed.storage.lastItalic = false;
    ed.storage.lastUnderline = false;
    ed.storage.lastStrike = false;
    ed.storage.__userSetColor = false;
}