/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

function normalizeHeadings(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    const headingStyles: Record<string, string> = {
        h1: 'font-size: 32px; line-height: 1.2; font-weight: 700; margin: 16px 0 10px',
        h2: 'font-size: 28px; line-height: 1.25; font-weight: 700; margin: 14px 0 9px',
        h3: 'font-size: 24px; line-height: 1.3; font-weight: 700; margin: 12px 0 8px',
        h4: 'font-size: 20px; line-height: 1.35; font-weight: 700; margin: 10px 0 7px',
        h5: 'font-size: 18px; line-height: 1.4; font-weight: 700; margin: 8px 0 6px',
        h6: 'font-size: 16px; line-height: 1.45; font-weight: 700; margin: 6px 0 5px',
    };

    Array.from(root.querySelectorAll('h1, h2, h3, h4, h5, h6')).forEach((heading) => {
        const el = heading as HTMLElement;
        const tag = el.tagName.toLowerCase();

        appendStyle(el, headingStyles[tag]);

        Array.from(el.querySelectorAll('span[style]')).forEach((span) => {
            removeStyleProperties(span as HTMLElement, ['font-size', 'line-height']);
        });
    });

    return root.innerHTML;
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function appendStyle(el: HTMLElement, declaration: string): void {
    const current = el.getAttribute('style') || '';
    const next = current
        ? `${current.replace(/;?\s*$/, '')}; ${declaration}`
        : declaration;

    el.setAttribute('style', next);
}

function removeStyleProperties(el: HTMLElement, properties: string[]): void {
    const current = el.getAttribute('style') || '';

    if (!current) return;

    const cleaned = current
        .split(';')
        .map((s) => s.trim())
        .filter((s) => {
            if (!s) return false;

            return !properties.some((property) =>
                new RegExp(`^${escapeRegExp(property)}\\s*:`, 'i').test(s),
            );
        })
        .join('; ');

    if (cleaned) {
        el.setAttribute('style', cleaned);
    } else {
        el.removeAttribute('style');
    }
}

function setStyleProperty(el: HTMLElement, property: string, value: string): void {
    removeStyleProperties(el, [property]);
    appendStyle(el, `${property}: ${value}`);
}

function hasStyleProperty(style: string, property: string): boolean {
    return new RegExp(`(?:^|;)\\s*${escapeRegExp(property)}\\s*:`, 'i').test(style);
}

function getStyleValue(style: string, property: string): string | null {
    const pattern = new RegExp(
        `(?:^|;)\\s*${escapeRegExp(property)}\\s*:\\s*([^;]+)`,
        'i',
    );

    const match = style.match(pattern);
    return match?.[1]?.trim() ?? null;
}

function isNoneOrZero(value: string | null): boolean {
    if (!value) return false;

    return /^(none|0|0px)(?:\s*!important)?$/i.test(value.trim());
}

function hasBorderlessClassOrData(cell: HTMLTableCellElement): boolean {
    return (
        cell.classList.contains('tiptap-cell-no-border') ||
        cell.getAttribute('data-borderless') === 'true' ||
        cell.getAttribute('data-kix-borderless') === 'true' ||
        cell.getAttribute('data-kix-cell-borderless') === 'true'
    );
}

type BorderlessSides = {
    all: boolean;
    top: boolean;
    right: boolean;
    bottom: boolean;
    left: boolean;
};

function getBorderlessSides(cell: HTMLTableCellElement): BorderlessSides {
    const style = cell.getAttribute('style') || '';

    const result: BorderlessSides = {
        all: false,
        top: false,
        right: false,
        bottom: false,
        left: false,
    };

    if (hasBorderlessClassOrData(cell)) {
        result.all = true;
        result.top = true;
        result.right = true;
        result.bottom = true;
        result.left = true;
        return result;
    }

    const border = getStyleValue(style, 'border');
    const borderStyle = getStyleValue(style, 'border-style');
    const borderWidth = getStyleValue(style, 'border-width');

    if (
        isNoneOrZero(border) ||
        isNoneOrZero(borderStyle) ||
        isNoneOrZero(borderWidth)
    ) {
        result.all = true;
        result.top = true;
        result.right = true;
        result.bottom = true;
        result.left = true;
        return result;
    }

    (['top', 'right', 'bottom', 'left'] as const).forEach((side) => {
        const sideBorder = getStyleValue(style, `border-${side}`);
        const sideStyle = getStyleValue(style, `border-${side}-style`);
        const sideWidth = getStyleValue(style, `border-${side}-width`);

        if (
            isNoneOrZero(sideBorder) ||
            isNoneOrZero(sideStyle) ||
            isNoneOrZero(sideWidth)
        ) {
            result[side] = true;
        }
    });

    result.all = result.top && result.right && result.bottom && result.left;

    return result;
}

function getOwnCells(table: HTMLTableElement): HTMLTableCellElement[] {
    const cells: HTMLTableCellElement[] = [];
    const directRows: HTMLTableRowElement[] = [];

    Array.from(table.children).forEach((child) => {
        const tag = child.tagName.toLowerCase();

        if (tag === 'tr') {
            directRows.push(child as HTMLTableRowElement);
            return;
        }

        if (tag === 'thead' || tag === 'tbody' || tag === 'tfoot') {
            Array.from(child.children).forEach((row) => {
                if (row.tagName.toLowerCase() === 'tr') {
                    directRows.push(row as HTMLTableRowElement);
                }
            });
        }
    });

    directRows.forEach((row) => {
        Array.from(row.children).forEach((cell) => {
            const tag = cell.tagName.toLowerCase();

            if (tag === 'td' || tag === 'th') {
                cells.push(cell as HTMLTableCellElement);
            }
        });
    });

    return cells;
}

function normalizeCellWidth(cell: HTMLTableCellElement): void {
    const style = cell.getAttribute('style') || '';

    const widthFromStyle = style.match(/(?:^|;)\s*width\s*:\s*(\d+)px/i)?.[1];
    const widthFromAttr = cell.getAttribute('width');
    const width = widthFromStyle || widthFromAttr;

    if (width) {
        setStyleProperty(cell, 'width', `${width}px`);
        cell.setAttribute('width', width);
    }
}

function normalizeDirectCellParagraphs(cell: HTMLTableCellElement): void {
    Array.from(cell.children).forEach((child) => {
        if (child.tagName.toLowerCase() !== 'p') return;

        const p = child as HTMLElement;

        removeStyleProperties(p, ['padding', 'margin']);
        appendStyle(p, 'padding: 0');
        appendStyle(p, 'margin: 0');
    });
}

function normalizeCellBorder(cell: HTMLTableCellElement): void {
    const borderless = getBorderlessSides(cell);

    removeStyleProperties(cell, [
        'border',
        'border-top',
        'border-right',
        'border-bottom',
        'border-left',
        'border-style',
        'border-width',
        'border-color',
        'border-top-style',
        'border-right-style',
        'border-bottom-style',
        'border-left-style',
        'border-top-width',
        'border-right-width',
        'border-bottom-width',
        'border-left-width',
        'border-top-color',
        'border-right-color',
        'border-bottom-color',
        'border-left-color',
        'border-image',
    ]);

    if (borderless.all) {
        appendStyle(cell, 'border: none !important');
        cell.classList.add('tiptap-cell-no-border');
        return;
    }

    appendStyle(cell, 'border: 1px solid #bfbfbf');

    if (borderless.top) {
        appendStyle(cell, 'border-top: none !important');
    }

    if (borderless.right) {
        appendStyle(cell, 'border-right: none !important');
    }

    if (borderless.bottom) {
        appendStyle(cell, 'border-bottom: none !important');
    }

    if (borderless.left) {
        appendStyle(cell, 'border-left: none !important');
    }
}

function normalizeTablesPreservingNestedTables(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    const tables = Array.from(root.querySelectorAll('table')).reverse() as HTMLTableElement[];

    tables.forEach((table) => {
        const originalClasses = table.getAttribute('class') || '';
        const keptClasses = originalClasses
            .split(/\s+/)
            .filter(Boolean)
            .filter((c) => !['table', 'table-bordered', 'w-100', 'align-middle'].includes(c));

        const ownCells = getOwnCells(table);
        const borderlessCells = ownCells.filter((cell) => getBorderlessSides(cell).all);

        const isFullyBorderless =
            ownCells.length > 0 && borderlessCells.length === ownCells.length;

        const hasAnyBorderless =
            borderlessCells.length > 0 && borderlessCells.length < ownCells.length;

        const tableClasses = isFullyBorderless
            ? ['w-100', 'align-middle']
            : ['table', 'table-bordered', 'w-100', 'align-middle'];

        table.setAttribute('frame', 'void');
        table.setAttribute('rules', 'none');
        table.setAttribute('cellpadding', '6');
        table.setAttribute('cellspacing', '0');
        table.setAttribute('width', '100%');
        table.setAttribute('class', [...tableClasses, ...keptClasses].join(' '));

        removeStyleProperties(table, [
            'border',
            'border-top',
            'border-right',
            'border-bottom',
            'border-left',
            'border-style',
            'border-width',
            'border-color',
            'border-image',
            'border-collapse',
            'border-spacing',
            'width',
        ]);

        appendStyle(table, hasAnyBorderless ? 'border-collapse: separate' : 'border-collapse: collapse');
        appendStyle(table, 'border-spacing: 0');
        appendStyle(table, 'width: 100%');
        appendStyle(table, 'border: 0 !important');
        appendStyle(table, 'border-top: 0 !important');
        appendStyle(table, 'border-right: 0 !important');
        appendStyle(table, 'border-bottom: 0 !important');
        appendStyle(table, 'border-left: 0 !important');

        ownCells.forEach((cell) => {
            const tag = cell.tagName.toLowerCase();
            const style = cell.getAttribute('style') || '';

            normalizeCellWidth(cell);
            normalizeDirectCellParagraphs(cell);

            if (tag === 'th' && !hasStyleProperty(style, 'text-align')) {
                appendStyle(cell, 'text-align: left');
            }

            normalizeCellBorder(cell);
        });
    });

    return root.innerHTML;
}

function normalizeBlockquotes(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('blockquote')).forEach((blockquote) => {
        const el = blockquote as HTMLElement;

        appendStyle(
            el,
            'border-left: 3px solid #ccc; padding-left: 10px; margin: 10px 0; font-style: italic',
        );
    });

    return root.innerHTML;
}

function normalizePreBlocks(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('pre')).forEach((pre) => {
        const preEl = pre as HTMLElement;
        const style =
            'background-color: #f4f4f4; font-family: monospace; padding: 10px; border-radius: 4px; white-space: pre-wrap; word-break: break-word';

        appendStyle(preEl, style);

        if (!preEl.querySelector('code')) {
            const code = document.createElement('code');
            code.setAttribute('style', style);

            while (preEl.firstChild) {
                code.appendChild(preEl.firstChild);
            }

            preEl.appendChild(code);
        }
    });

    return root.innerHTML;
}

function normalizeLinks(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('a[href]')).forEach((a) => {
        const link = a as HTMLAnchorElement;

        let href = (link.getAttribute('href') || '').trim().replace(/"/g, '&quot;');

        if (!/^https?:\/\//i.test(href)) {
            href = `https://${href}`;
        }

        try {
            const urlObj = new URL(href);

            const parts = urlObj.hostname.split('.');
            if (!urlObj.hostname.startsWith('www.') && parts.length === 2) {
                urlObj.hostname = `www.${urlObj.hostname}`;
            }

            href = urlObj.toString();
        } catch {
            // noop
        }

        link.setAttribute('href', href);

        if (!link.getAttribute('target')) {
            link.setAttribute('target', '_blank');
        }

        if (!link.getAttribute('rel')) {
            link.setAttribute('rel', 'noopener noreferrer');
        }

        const existingClasses = link.getAttribute('class') || '';
        const classList = existingClasses
            .split(/\s+/)
            .filter(Boolean)
            .filter((c) => c !== 'custom-link-class');

        classList.push('custom-link-class');

        link.setAttribute('class', classList.join(' '));
    });

    return root.innerHTML;
}

function normalizeParagraphsOutsideTables(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('p')).forEach((p) => {
        const pEl = p as HTMLElement;

        if (pEl.closest('td, th')) {
            return;
        }

        removeStyleProperties(pEl, ['padding', 'margin']);
    });

    return root.innerHTML;
}

function removeEmptySpans(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('span')).forEach((span) => {
        const el = span as HTMLElement;

        if ((el.textContent || '').trim()) {
            return;
        }

        if (el.querySelector('img, table, br')) {
            return;
        }

        el.remove();
    });

    return root.innerHTML;
}

function preserveConsecutiveSpaces(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_TEXT,
    );

    let node = walker.nextNode();

    while (node) {
        const textNode = node as Text;
        const parent = textNode.parentElement;

        if (!parent?.closest('pre, code')) {
            textNode.nodeValue = (textNode.nodeValue || '').replace(
                / {2,}/g,
                (spaces) =>
                    '\u00a0'.repeat(spaces.length - 1) + ' ',
            );
        }

        node = walker.nextNode();
    }

    return root.innerHTML;
}

function normalizeImages(inputHtml: string): string {
    const root = document.createElement('div');
    root.innerHTML = inputHtml;

    Array.from(root.querySelectorAll('img')).forEach((img) => {
        let src = img.getAttribute('src') || '';

        if (src) {
            const isData = /^data:image\//i.test(src);
            const isCid = /^cid:/i.test(src);

            if (!isData && !isCid) {
                if (/^\/\//.test(src)) {
                    src = `https:${src}`;
                } else if (/^https?:\/\//i.test(src)) {
                    // already ok
                } else if (/^[\w.-]+\.[a-z]{2,}/i.test(src)) {
                    src = `https://${src}`;
                }
            }

            img.setAttribute('src', src);
        }

        const style = img.getAttribute('style') || '';
        const widthFromStyle = style.match(/(?:^|;)\s*width\s*:\s*(\d+)px/i)?.[1];
        const widthFromAttr = img.getAttribute('width');
        const widthFromData = img.getAttribute('data-width');
        const width = widthFromStyle || widthFromAttr || widthFromData;

        const align = img.getAttribute('data-align');

        removeStyleProperties(img, [
            'width',
            'display',
            'margin-left',
            'margin-right',
            'float',
        ]);

        if (width) {
            appendStyle(img, `width: ${width}px`);
            img.setAttribute('width', width);
        }

        appendStyle(img, 'display: block');
        appendStyle(img, 'margin-bottom: 2px');

        if (align === 'center') {
            appendStyle(img, 'margin-left: auto');
            appendStyle(img, 'margin-right: auto');
            appendStyle(img, 'float: none');
        } else if (align === 'right') {
            appendStyle(img, 'margin-left: auto');
            appendStyle(img, 'margin-right: 0');
            appendStyle(img, 'float: none');
        } else if (align === 'left') {
            appendStyle(img, 'margin-left: 0');
            appendStyle(img, 'margin-right: auto');
            appendStyle(img, 'float: none');
        }
    });

    return root.innerHTML;
}

export function prepareHtmlForEmail(rawHtml: string): string {
    let html = rawHtml || '';

    html = html.replace(/<p><br><\/p>/g, '');
    html = html.replace(/ class="[^"]*tiptap-editor-body[^"]*"/g, '');

    html = normalizeTablesPreservingNestedTables(html);
    html = normalizeHeadings(html);

    html = normalizeBlockquotes(html);
    html = normalizePreBlocks(html);
    html = normalizeLinks(html);
    html = normalizeParagraphsOutsideTables(html);
    html = removeEmptySpans(html);
    html = preserveConsecutiveSpaces(html);
    html = normalizeImages(html);

    return html;
}