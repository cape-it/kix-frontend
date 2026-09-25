/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import type { ResolvedPos } from '@tiptap/pm/model';

export function findTextmoduleSuggestionMatch({
    char,
    $position,
}: {
    char: string;
    $position: ResolvedPos;
}): {
    range: { from: number; to: number };
    query: string;
    text: string;
} | null {
    if (!char) {
        return null;
    }

    const parent = $position.parent;

    if (!parent.isTextblock) {
        return null;
    }

    const textBefore = parent.textBetween(
        0,
        $position.parentOffset,
        '',
        '',
    );

    const escapedChar = char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = textBefore.match(
        new RegExp(`(?:^|[\\s\\u00a0])(${escapedChar}[^\\s:]*)$`),
    );

    if (!match) {
        return null;
    }

    const text = match[1];
    const from = $position.pos - text.length;

    return {
        range: {
            from,
            to: $position.pos,
        },
        query: text.slice(char.length),
        text,
    };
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

    const out = tmp.innerHTML || '<p></p>';
    return out;
}

export function unwrapNeutralSpans(root: HTMLElement): void {
    const spans = root.querySelectorAll('span');
    for (let i = 0; i < spans.length; i++) {
        const span = spans.item(i) as HTMLElement;
        const attrCount = span.attributes?.length ?? 0;
        const style = span.getAttribute('style')?.trim() || '';

        const hasUsefulStyle =
            /(?:^|;)\s*(font-(family|size)|color|text-decoration|font-weight|font-style|vertical-align)\s*:/i
                .test(style);
        const hasOtherAttrs =
            Array.from(span.attributes).some((a) => a.name.toLowerCase() !== 'style');

        const isNeutral = (attrCount === 0) || (!hasUsefulStyle && !hasOtherAttrs);

        if (isNeutral) {
            const parent = span.parentNode;
            if (!parent) continue;
            while (span.firstChild) parent.insertBefore(span.firstChild, span);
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

    for (const n of Array.from(children)) {
        if (n.nodeType === 8) continue;
        if (n.nodeType === 3 && !(n.textContent || '').trim()) continue;
        firstMeaningful = n;
        break;
    }

    const needsWrap =
        !firstMeaningful ||
        firstMeaningful.nodeType === 3 ||
        (firstMeaningful?.nodeType === 1 && !blockTag.test((firstMeaningful as Element).tagName));

    if (needsWrap) {
        const p = document.createElement('p');
        while (tmp.firstChild) p.appendChild(tmp.firstChild);
        tmp.appendChild(p);
    }

    unwrapNeutralSpans(tmp);

    const out = tmp.innerHTML.trim() || '<p></p>';
    return out;
}

export function isEmptyEditorValue(value: string | undefined | null): boolean {
    if (!value) {
        return true;
    }

    let normalized = '';

    try {
        normalized = normalizeForTiptap(value).trim();
    } catch {
        normalized = String(value || '').trim();
    }

    const tmp = document.createElement('div');
    tmp.innerHTML = normalized;

    const text = (tmp.textContent || '').replace(/\u00a0/g, '').trim();
    const hasContentNode = !!tmp.querySelector('img, table, video, audio, iframe, hr');

    return !text && !hasContentNode;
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
        /* noop */
    }
}

export function findLinkRangeFromDomAnchor(
    view: any,
    anchor: HTMLAnchorElement,
): { from: number; to: number; href: string } | null {
    try {
        const href = (anchor.getAttribute('href') || '').trim();

        if (!href) {
            return null;
        }

        const linkMark = view?.state?.schema?.marks?.link;

        if (!linkMark) {
            return null;
        }

        const from = view.posAtDOM(anchor, 0);
        const to = view.posAtDOM(anchor, anchor.childNodes.length);

        const docSize = view.state.doc.content.size;
        const safeFrom = Math.max(0, Math.min(from, docSize));
        const safeTo = Math.max(0, Math.min(to, docSize));

        if (safeTo <= safeFrom) {
            return null;
        }

        let hasLink = false;

        view.state.doc.nodesBetween(safeFrom, safeTo, (node: any): boolean | void => {
            if (hasLink) {
                return false;
            }

            if (node?.isText && linkMark.isInSet(node.marks)) {
                hasLink = true;
                return false;
            }
        });

        if (!hasLink) {
            return null;
        }

        return {
            from: safeFrom,
            to: safeTo,
            href,
        };
    } catch {
        return null;
    }
}

export function moveCursorAfterRemovedLink(editor: any, position: number): void {
    try {
        const safePosition = Math.min(position, editor.state.doc.content.size);

        editor
            .chain()
            .setTextSelection(safePosition)
            .command(({ tr }) => {
                tr.setStoredMarks(null);
                return true;
            })
            .focus()
            .run();
    } catch {
        editor?.view?.focus?.();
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

    ch.run();
}

export function syncHighlightLikeNormalMark(ed: any): void {
    try {
        const { state, view } = ed;
        const { selection } = state;

        const selectionMarks = toMarkArray(selection.$from.marks());
        const storedMarks = toMarkArray(state.storedMarks || []);

        const selectionHighlight = selectionMarks.find(
            (mark: any) => mark?.type?.name === 'highlight',
        );

        const storedHighlight = storedMarks.find(
            (mark: any) => mark?.type?.name === 'highlight',
        );

        const sameToolbarSelection =
            ed.storage.__highlightToolbarFrom === selection.from &&
            ed.storage.__highlightToolbarTo === selection.to;

        if (selectionHighlight?.attrs?.color) {
            ed.storage.lastHighlightColor = selectionHighlight.attrs.color;
            return;
        }

        if (storedHighlight?.attrs?.color && sameToolbarSelection) {
            ed.storage.lastHighlightColor = storedHighlight.attrs.color;
            return;
        }

        if (storedHighlight) {
            const nextMarks = storedMarks.filter(
                (mark: any) => mark?.type?.name !== 'highlight',
            );

            view.dispatch(
                state.tr.setStoredMarks(nextMarks.length ? nextMarks : null),
            );
        }

        ed.storage.lastHighlightColor = null;
        ed.storage.__highlightToolbarFrom = null;
        ed.storage.__highlightToolbarTo = null;
    } catch {
        // noop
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

        const result = container.innerHTML;
        return normalizeForTiptap(result);
    } catch {
        return html;
    }
}

interface KixPlaceholderTextNode {
    node: Text;
    from: number;
    to: number;
}

interface KixPlaceholderTypography {
    fontFamily: string | null;
    fontSize: string | null;
    color: string | null;
}

function getKixPlaceholderTextIndex(
    root: HTMLElement,
): { text: string; nodes: KixPlaceholderTextNode[] } {
    let text = '';
    const nodes: KixPlaceholderTextNode[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

    let current = walker.nextNode();

    while (current) {
        const value = current.nodeValue || '';

        if (value) {
            const from = text.length;
            text += value;
            nodes.push({
                node: current as Text,
                from,
                to: text.length,
            });
        }

        current = walker.nextNode();
    }

    return { text, nodes };
}

function resolveKixPlaceholderPosition(
    nodes: KixPlaceholderTextNode[],
    position: number,
    endPosition: boolean,
): { node: Text; offset: number } | null {
    const candidates = endPosition ? [...nodes].reverse() : nodes;
    const entry = candidates.find((candidate) =>
        endPosition
            ? candidate.from < position && position <= candidate.to
            : candidate.from <= position && position < candidate.to
    );

    return entry
        ? {
            node: entry.node,
            offset: position - entry.from,
        }
        : null;
}

function getExplicitKixPlaceholderTypography(
    node: Text,
    root: HTMLElement,
): KixPlaceholderTypography {
    const typography: KixPlaceholderTypography = {
        fontFamily: null,
        fontSize: null,
        color: null,
    };

    let element = node.parentElement;

    while (element) {
        if (!typography.fontFamily) {
            typography.fontFamily =
                element.style.fontFamily?.trim() ||
                (
                    element.tagName.toLowerCase() === 'font'
                        ? element.getAttribute('face')?.trim() || null
                        : null
                );
        }

        if (!typography.fontSize) {
            typography.fontSize = element.style.fontSize?.trim() || null;
        }

        if (!typography.color) {
            typography.color =
                element.style.color?.trim() ||
                (
                    element.tagName.toLowerCase() === 'font'
                        ? element.getAttribute('color')?.trim() || null
                        : null
                );
        }

        if (
            typography.fontFamily &&
            typography.fontSize &&
            typography.color
        ) {
            break;
        }

        if (element === root) {
            break;
        }

        element = element.parentElement;
    }

    return typography;
}

function getKixPlaceholderTypography(
    root: HTMLElement,
    nodes: KixPlaceholderTextNode[],
    from: number,
    to: number,
): KixPlaceholderTypography {
    const typography: KixPlaceholderTypography = {
        fontFamily: null,
        fontSize: null,
        color: null,
    };

    const affectedNodes = nodes.filter(
        (entry) => entry.from < to && entry.to > from,
    );

    for (const entry of affectedNodes) {
        const current = getExplicitKixPlaceholderTypography(
            entry.node,
            root,
        );

        typography.fontFamily =
            typography.fontFamily || current.fontFamily;
        typography.fontSize =
            typography.fontSize || current.fontSize;
        typography.color =
            typography.color || current.color;

        if (
            typography.fontFamily &&
            typography.fontSize &&
            typography.color
        ) {
            break;
        }
    }

    return typography;
}

function collectKixPlaceholderWrappers(
    root: HTMLElement,
    nodes: KixPlaceholderTextNode[],
    from: number,
    to: number,
): HTMLElement[] {
    const wrappers = new Set<HTMLElement>();

    nodes
        .filter((entry) => entry.from < to && entry.to > from)
        .forEach((entry) => {
            let element = entry.node.parentElement;

            while (element && element !== root) {
                wrappers.add(element);
                element = element.parentElement;
            }
        });

    return Array.from(wrappers);
}

function removeEmptyKixPlaceholderWrapper(node: Node): void {
    if (!(node instanceof HTMLElement)) {
        return;
    }

    const hasContentNode = !!node.querySelector(
        'img, br, hr, table, video, audio, iframe',
    );

    if (!(node.textContent || '') && !hasContentNode) {
        node.remove();
    }
}

function sanitizeKixPlaceholderRange(
    root: HTMLElement,
    from: number,
    to: number,
    placeholder: string,
): void {
    const index = getKixPlaceholderTextIndex(root);
    const start = resolveKixPlaceholderPosition(index.nodes, from, false);
    const end = resolveKixPlaceholderPosition(index.nodes, to, true);

    if (!start || !end) {
        return;
    }

    const typography = getKixPlaceholderTypography(
        root,
        index.nodes,
        from,
        to,
    );

    const placeholderIsSplit = start.node !== end.node;

    if (!placeholderIsSplit && typography.fontFamily) {
        return;
    }

    const wrappers = collectKixPlaceholderWrappers(
        root,
        index.nodes,
        from,
        to,
    );

    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);

    if (range.toString() !== placeholder) {
        return;
    }

    range.deleteContents();

    const replacement = document.createElement('span');
    replacement.textContent = placeholder;

    replacement.style.fontFamily =
        typography.fontFamily || 'Arial';

    if (typography.fontSize) {
        replacement.style.fontSize = typography.fontSize;
    }

    if (typography.color) {
        replacement.style.color = typography.color;
    }

    range.insertNode(replacement);

    wrappers
        .reverse()
        .forEach(removeEmptyKixPlaceholderWrapper);

    root.normalize();
}

function sanitizeKixPlaceholdersInBlock(root: HTMLElement): void {
    const index = getKixPlaceholderTextIndex(root);
    const pattern = /<KIX_[^<>\s]+>/gi;
    const matches: Array<{ from: number; to: number; value: string }> = [];

    let match: RegExpExecArray | null;

    while ((match = pattern.exec(index.text)) !== null) {
        matches.push({
            from: match.index,
            to: match.index + match[0].length,
            value: match[0],
        });
    }

    matches
        .sort((first, second) => second.from - first.from)
        .forEach((placeholderMatch) => {
            sanitizeKixPlaceholderRange(
                root,
                placeholderMatch.from,
                placeholderMatch.to,
                placeholderMatch.value,
            );
        });
}

export function sanitizeKixPlaceholderTextStyles(html: string): string {
    if (!html || !/KIX_/i.test(html)) {
        return html;
    }

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const blockSelector =
            'p, h1, h2, h3, h4, h5, h6, li, td, th, blockquote, pre';

        const blocks = Array.from(
            container.querySelectorAll<HTMLElement>(blockSelector),
        ).filter((block) => !block.querySelector(blockSelector));

        (blocks.length ? blocks : [container]).forEach(
            sanitizeKixPlaceholdersInBlock,
        );

        return container.innerHTML;
    } catch {
        return html;
    }
}

function splitSpanAroundJobVariableMarker(
    span: HTMLElement,
    marker: HTMLElement,
): void {
    const parent = span.parentNode;

    if (!parent) {
        return;
    }

    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(span);
    beforeRange.setEndBefore(marker);

    const afterRange = document.createRange();
    afterRange.selectNodeContents(span);
    afterRange.setStartAfter(marker);

    const beforeFragment = beforeRange.cloneContents();
    const afterFragment = afterRange.cloneContents();

    const beforeSpan = span.cloneNode(false) as HTMLElement;
    const afterSpan = span.cloneNode(false) as HTMLElement;

    beforeSpan.appendChild(beforeFragment);
    afterSpan.appendChild(afterFragment);

    if (beforeSpan.childNodes.length) {
        parent.insertBefore(beforeSpan, span);
    }

    parent.insertBefore(marker, span);

    if (afterSpan.childNodes.length) {
        parent.insertBefore(afterSpan, span);
    }

    span.remove();
}

function liftJobVariableMarkerOutOfSpans(
    marker: HTMLElement,
    root: HTMLElement,
): void {
    let parent = marker.parentElement;

    while (parent && parent !== root) {
        const span = parent.closest('span') as HTMLElement | null;

        if (!span || span === root || !root.contains(span)) {
            break;
        }

        splitSpanAroundJobVariableMarker(span, marker);
        parent = marker.parentElement;
    }
}

function sanitizeJobVariableRange(
    root: HTMLElement,
    from: number,
    to: number,
    variable: string,
): void {
    const index = getKixPlaceholderTextIndex(root);
    const start = resolveKixPlaceholderPosition(index.nodes, from, false);
    const end = resolveKixPlaceholderPosition(index.nodes, to, true);

    if (!start || !end) {
        return;
    }

    const wrappers = collectKixPlaceholderWrappers(
        root,
        index.nodes,
        from,
        to,
    );

    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);

    if (range.toString() !== variable) {
        return;
    }

    range.deleteContents();

    const marker = document.createElement('span');
    marker.setAttribute('data-kix-job-variable-marker', 'true');
    marker.textContent = variable;

    range.insertNode(marker);

    liftJobVariableMarkerOutOfSpans(marker, root);

    marker.replaceWith(document.createTextNode(variable));

    wrappers
        .reverse()
        .forEach(removeEmptyKixPlaceholderWrapper);

    root.normalize();
}

interface JobVariableMatch {
    from: number;
    to: number;
    value: string;
}

function findJobVariableMatches(text: string): JobVariableMatch[] {
    const matches: JobVariableMatch[] = [];
    let index = text.indexOf('${');

    while (index !== -1) {
        const from = index;
        let depth = 1;
        let quote: string | null = null;
        let escaped = false;
        let to: number | null = null;

        for (let cursor = index + 2; cursor < text.length; cursor++) {
            const character = text[cursor];

            if (quote) {
                if (escaped) {
                    escaped = false;
                    continue;
                }

                if (character === '\\') {
                    escaped = true;
                    continue;
                }

                if (character === quote) {
                    quote = null;
                }

                continue;
            }

            if (character === '"' || character === '\'') {
                quote = character;
                continue;
            }

            if (character === '{') {
                depth++;
                continue;
            }

            if (character === '}') {
                depth--;

                if (depth === 0) {
                    to = cursor + 1;
                    break;
                }
            }
        }

        if (to !== null && to > from + 3) {
            matches.push({
                from,
                to,
                value: text.slice(from, to),
            });
        }

        const nextSearchPosition = to ?? index + 2;
        index = text.indexOf('${', nextSearchPosition);
    }

    return matches;
}

function sanitizeJobVariablesInBlock(root: HTMLElement): void {
    const index = getKixPlaceholderTextIndex(root);
    const matches = findJobVariableMatches(index.text);

    matches
        .sort((first, second) => second.from - first.from)
        .forEach((variableMatch) => {
            sanitizeJobVariableRange(
                root,
                variableMatch.from,
                variableMatch.to,
                variableMatch.value,
            );
        });
}

export function sanitizeJobVariableTextStyles(html: string): string {
    if (!html || !html.includes('${')) {
        return html;
    }

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const blockSelector =
            'p, h1, h2, h3, h4, h5, h6, li, td, th, blockquote, pre';

        const blocks = Array.from(
            container.querySelectorAll<HTMLElement>(blockSelector),
        ).filter((block) => !block.querySelector(blockSelector));

        (blocks.length ? blocks : [container]).forEach(
            sanitizeJobVariablesInBlock,
        );

        return container.innerHTML;
    } catch {
        return html;
    }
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

            if (/^data:image\//i.test(src)) {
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

        const el =
            node instanceof HTMLElement
                ? node
                : (node as any)?.parentElement || null;

        if (!el) return false;

        return !!el.closest(
            'blockquote, .gmail_quote, .moz-cite-prefix, [data-kix-quoted="true"], [data-quoted="true"]',
        );
    } catch {
        return false;
    }
}

export function hasQuotedContent(ed: any): boolean {
    try {
        const root = ed?.view?.dom as HTMLElement | null;
        if (!root) return false;

        return !!root.querySelector(
            'blockquote, .gmail_quote, .moz-cite-prefix, [data-kix-quoted="true"], [data-quoted="true"]',
        );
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

    const selectionHasExplicitColor =
        !!tsMark && hasOwnAttr(tsMark.attrs || {}, 'color');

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
    const selectionHasExplicitColor =
        !!tsMark && hasOwnAttr(tsMark.attrs || {}, 'color');

    return !insideQuotedContent && !emptyTextblock && selectionHasExplicitColor;
}

export function syncLastTypographyFromSelection(
    ed: any,
    defaultFontFamily = 'Arial',
    defaultFontSize = '14',
): void {
    if (!ed) return;

    const { state } = ed;
    const replyContext = hasQuotedContent(ed);
    const insideQuotedContent = isSelectionInsideQuotedContent(ed);

    const selectionMarks = toMarkArray(
        state.selection.$from.marks(),
    );
    const storedMarks = toMarkArray(
        state.storedMarks || [],
    );

    const ms =
        state.selection.empty && storedMarks.length
            ? storedMarks
            : selectionMarks;

    const tsMark = ms.find((m: any) => m?.type?.name === 'textStyle') || null;

    const hasFamily = !!(tsMark && hasOwnAttr(tsMark.attrs || {}, 'fontFamily'));
    const hasSize = !!(tsMark && hasOwnAttr(tsMark.attrs || {}, 'fontSize'));

    const nextFamily = hasFamily
        ? (tsMark.attrs.fontFamily || defaultFontFamily)
        : replyContext
            ? null
            : (ed.storage.lastFontFamily || defaultFontFamily);

    const nextSize = hasSize
        ? (tsMark.attrs.fontSize || defaultFontSize)
        : replyContext
            ? null
            : (ed.storage.lastFontSize || defaultFontSize);

    const nextColor = resolveSafeNextColor(ed, tsMark);

    if (!insideQuotedContent && (!replyContext || hasFamily)) {
        ed.storage.lastFontFamily = nextFamily;
    }

    if (!insideQuotedContent && (!replyContext || hasSize)) {
        ed.storage.lastFontSize = nextSize;
    }

    if (
        !insideQuotedContent &&
        (!replyContext || ed.storage.__userSetColor)
    ) {
        ed.storage.lastFontColor = nextColor;
    }

    try {
        const { view } = ed;
        const m = state.schema.marks as any;

        const stored: any[] = [];

        if (m.textStyle) {
            const textStyleAttrs: any = {};

            if (!insideQuotedContent && nextFamily) {
                textStyleAttrs.fontFamily = nextFamily;
            }

            if (!insideQuotedContent && nextSize) {
                textStyleAttrs.fontSize = nextSize;
            }

            if (
                shouldWriteColorIntoStoredMarks(ed, tsMark) &&
                typeof nextColor !== 'undefined' &&
                nextColor !== null &&
                nextColor !== ''
            ) {
                textStyleAttrs.color = nextColor;
            }

            if (Object.keys(textStyleAttrs).length) {
                stored.push(m.textStyle.create(textStyleAttrs));
            }
        }

        for (const mark of ms) {
            const n = mark?.type?.name;

            if (!n || n === 'textStyle') continue;

            stored.push(mark);
        }

        view.dispatch(state.tr.setStoredMarks(stored.length ? stored : null));
    } catch {
        // noop
    }
}

export function applyDefaultsIntoEmptyBlock(ed: any): void {
    const { state } = ed;
    const $from = state.selection.$from;

    const isEmptyBlock = $from.parent?.isTextblock && $from.parent.content.size === 0;
    if (!isEmptyBlock) return;

    if (isSelectionInsideQuotedContent(ed)) {
        return;
    }

    let chain = ed.chain().focus();
    const lastFont = ed.storage.lastFontFamily || null;
    const lastSize = ed.storage.lastFontSize || null;
    const lastColor = ed.storage.lastFontColor || null;
    const replyContext = hasQuotedContent(ed);

    if (lastFont) chain = chain.setFontFamily(lastFont);
    if (lastSize) chain = chain.setFontSize(lastSize);
    if (lastColor && (!replyContext || ed.storage.__userSetColor)) {
        chain = chain.setColor(lastColor);
    }
    if (ed.storage.lastBold) chain = chain.setMark('bold');
    if (ed.storage.lastItalic) chain = chain.setMark('italic');
    if (ed.storage.lastUnderline) chain = chain.setMark('underline');
    if (ed.storage.lastStrike) chain = chain.setMark('strike');

    chain.run();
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
}

export function installEmptyDocDefaultReset(ed: any, toolbarEl: HTMLElement): void {
    const isOnlyEmptyParagraph = (): boolean => {
        const doc = ed.state.doc;
        return (
            doc.childCount === 1 &&
            doc.firstChild?.type?.name === 'paragraph' &&
            doc.firstChild.content.size === 0
        );
    };

    const setToolbarUIToDefaults = (): void => {
        const hi = toolbarEl.querySelector('.highlight-icon') as HTMLElement | null;
        if (hi) hi.style.backgroundColor = 'transparent';

        const fontBtn = toolbarEl.querySelector('.tiptap-font-dropdown-button') as HTMLElement | null;
        if (fontBtn?.childNodes?.[0]) {
            (fontBtn.childNodes[0] as any).textContent = 'Arial';
        }

        const sizeBtn = toolbarEl.querySelector('.tiptap-fontsize-dropdown-button') as HTMLElement | null;
        if (sizeBtn?.childNodes?.[0]) {
            (sizeBtn.childNodes[0] as any).textContent = '14px';
        }
    };

    const ensureDefaultsIfEmpty = (): void => {
        if (!isOnlyEmptyParagraph()) return;

        setPlainTypingDefaults(ed);
        setToolbarUIToDefaults();

        try {
            const pos = Math.max(1, ed.state.doc.content.size - 1);
            ed.chain().setTextSelection(pos).run();
        } catch {
            // noop
        }
    };

    ed.on('update', ensureDefaultsIfEmpty);
    ed.on('transaction', ({ transaction }: any) => {
        if (transaction.docChanged) ensureDefaultsIfEmpty();
    });

    ensureDefaultsIfEmpty();
}

export function setEditorToolbarVisibility(
    toolbar: HTMLDivElement | undefined | null,
    visibility: boolean,
): void {
    if (visibility && toolbar?.classList.contains('d-none')) {
        toolbar.classList.remove('d-none');
    } else if (!visibility && !toolbar?.classList.contains('d-none')) {
        toolbar?.classList.add('d-none');
    }
}

export function hasQuotedReplyContent(ed: any): boolean {
    try {
        const root = ed?.view?.dom as HTMLElement | null;
        if (!root) return false;

        if (
            root.querySelector(
                [
                    'blockquote',
                    '.gmail_quote',
                    '.moz-cite-prefix',
                    '[data-kix-quoted="true"]',
                    '[data-quoted="true"]',
                ].join(','),
            )
        ) {
            return true;
        }

        const text = root.textContent || '';

        return (
            /\bwrote\s+\d{1,2}\/\d{1,2}\/\d{4}/i.test(text) ||
            /\bwrote\s+\d{4}-\d{2}-\d{2}/i.test(text) ||
            /Classification:\s*Internal/i.test(text)
        );
    } catch {
        return false;
    }
}

export function isFocusedQuotedReply(ed: any): boolean {
    try {
        return !!ed?.isFocused && hasQuotedReplyContent(ed);
    } catch {
        return false;
    }
}

export function updateQuotedReplyClass(ed: any): void {
    try {
        const root = ed?.view?.dom as HTMLElement | null;
        if (!root) return;

        root.classList.toggle('kix-quoted-reply-editor', hasQuotedReplyContent(ed));
    } catch {
        // noop
    }
}

export function compactQuotedReplyHtml(html: string | undefined | null): string {
    if (!html) return '<p></p>';

    try {
        const container = document.createElement('div');
        container.innerHTML = html;

        const quoteRoots = container.querySelectorAll(
            [
                'blockquote',
                '.gmail_quote',
                '.moz-cite-prefix',
                '[data-kix-quoted="true"]',
                '[data-quoted="true"]',
            ].join(','),
        );

        quoteRoots.forEach((quoteRoot) => {
            const paragraphs = Array.from(quoteRoot.querySelectorAll('p'));

            paragraphs.forEach((p) => {
                const text = (p.textContent || '').replace(/\u00a0/g, '').trim();

                const onlyEmptyHtml = Array.from(p.childNodes).every((node) => {
                    if (node.nodeType === Node.TEXT_NODE) {
                        return !(node.textContent || '').replace(/\u00a0/g, '').trim();
                    }

                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const el = node as HTMLElement;
                        const tag = el.tagName.toLowerCase();

                        if (tag === 'br') return true;

                        if (tag === 'span') {
                            return !(el.textContent || '').replace(/\u00a0/g, '').trim();
                        }

                        return false;
                    }

                    return false;
                });

                if (!text && onlyEmptyHtml) {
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

export function isEmptyTiptapHtml(value: string | undefined | null): boolean {
    if (!value) {
        return true;
    }

    const normalized = String(value)
        .trim()
        .replace(/\s+/g, '')
        .replace(/&nbsp;/gi, '')
        .toLowerCase();

    if (!normalized) {
        return true;
    }

    return [
        '<p></p>',
        '<p><br></p>',
        '<p><br/></p>',
        '<p><br></br></p>',
    ].includes(normalized);
}

export function removeEmptyQuotedParagraphs(ed: any): void {
    try {
        const { state, view } = ed;
        const ranges: Array<{ from: number; to: number }> = [];

        state.doc.descendants((node: any, pos: number, parent: any) => {
            const isParagraph = node?.type?.name === 'paragraph';
            const isInsideBlockquote = parent?.type?.name === 'blockquote';

            if (!isParagraph || !isInsideBlockquote) {
                return true;
            }

            if (parent.childCount <= 1) {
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

export function prepareHtmlWithPreservedJobWhitespace(
    html: string,
    isJobContext: boolean,
    prepareHtml: (value: string) => string
): string {
    if (!isJobContext) {
        return prepareHtml(html);
    }

    const replacements: Array<[string, string]> = [];

    const protectedHtml = html.replace(
        /(<span\b[^>]*>)([ \t]+)(<\/span>)/gi,
        (
            _match: string,
            openingTag: string,
            whitespace: string,
            closingTag: string
        ): string => {
            const token =
                `KIXJOBWHITESPACE${replacements.length}TOKEN`;

            replacements.push([token, whitespace]);

            return `${openingTag}${token}${closingTag}`;
        }
    );

    let preparedHtml = prepareHtml(protectedHtml);

    replacements.forEach(([token, whitespace]) => {
        preparedHtml = preparedHtml.split(token).join(whitespace);
    });

    return preparedHtml;
}