/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

type AnySelection = any;

function styleHasNoBorder(styleRaw: unknown): boolean {
    const style = String(styleRaw || '');

    if (!style) return false;

    const has = (pattern: RegExp): boolean => pattern.test(style);

    return (
        /(?:^|;)\s*border\s*:\s*(none|0(?:px)?)(?:\s*!important)?\s*(?:;|$)/i.test(style) ||

        /(?:^|;)\s*border-style\s*:\s*none(?:\s*!important)?\s*(?:;|$)/i.test(style) ||
        /(?:^|;)\s*border-width\s*:\s*0(?:px)?(?:\s*!important)?\s*(?:;|$)/i.test(style) ||

        ['top', 'right', 'bottom', 'left'].every((side) =>
            has(new RegExp(`(?:^|;)\\s*border-${side}-style\\s*:\\s*none(?:\\s*!important)?\\s*(?:;|$)`, 'i')) ||
            has(new RegExp(`(?:^|;)\\s*border-${side}-width\\s*:\\s*0(?:px)?(?:\\s*!important)?\\s*(?:;|$)`, 'i'))
        )
    );
}

function isInTable(editor: any): boolean {
    try {
        const { state } = editor;
        const sel: AnySelection = state.selection;

        if (sel?.$anchorCell || sel?.$headCell) {
            return true;
        }

        const $from = sel?.$from;
        if (!$from) return false;

        for (let d = $from.depth; d > 0; d--) {
            const node = $from.node(d);
            if (!node) continue;

            if (
                node.type?.name === 'table' ||
                node.type?.name === 'tableRow' ||
                node.type?.name === 'tableCell' ||
                node.type?.name === 'tableHeader'
            ) {
                return true;
            }
        }

        return false;
    } catch {
        return false;
    }
}

function isMultiCellSelection(editor: any): boolean {
    try {
        const sel: AnySelection = editor.state.selection;
        if (!(sel?.$anchorCell && sel?.$headCell)) {
            return false;
        }

        if (typeof sel.$anchorCell.eq === 'function') {
            return !sel.$anchorCell.eq(sel.$headCell);
        }

        return true;
    } catch {
        return false;
    }
}

function getCurrentCellInfo(editor: any): { pos: number | null; node: any | null } {
    try {
        const { state } = editor;
        const { selection } = state;
        const $pos = selection.$anchor;

        if (!$pos) {
            return { pos: null, node: null };
        }

        for (let depth = $pos.depth; depth > 0; depth--) {
            const node = $pos.node(depth);
            if (node?.type?.name === 'tableCell' || node?.type?.name === 'tableHeader') {
                const pos = $pos.before(depth);
                const cellNode = state.doc.nodeAt(pos);
                return { pos, node: cellNode || null };
            }
        }

        return { pos: null, node: null };
    } catch {
        return { pos: null, node: null };
    }
}

function getCurrentTableInfo(editor: any): { pos: number | null; node: any | null } {
    try {
        const { state } = editor;
        const sel: AnySelection = state.selection;
        const $from = sel?.$from;

        if (!$from) {
            return { pos: null, node: null };
        }

        for (let depth = $from.depth; depth > 0; depth--) {
            const node = $from.node(depth);
            if (node?.type?.name === 'table') {
                const pos = $from.before(depth);
                return {
                    pos,
                    node: state.doc.nodeAt(pos),
                };
            }
        }

        return { pos: null, node: null };
    } catch {
        return { pos: null, node: null };
    }
}

function getCurrentTableDom(editor: any): HTMLElement | null {
    try {
        const { view } = editor;
        const { pos } = getCurrentTableInfo(editor);

        if (pos === null) {
            return null;
        }

        const dom = view.nodeDOM(pos);
        return dom instanceof HTMLElement ? dom : null;
    } catch {
        return null;
    }
}

function getScrollParents(el: HTMLElement | null): HTMLElement[] {
    const result: HTMLElement[] = [];
    let cur = el?.parentElement || null;

    while (cur) {
        const style = window.getComputedStyle(cur);
        const overflowY = style.overflowY;
        const overflowX = style.overflowX;

        const isScrollable =
            /(auto|scroll|overlay)/.test(overflowY) ||
            /(auto|scroll|overlay)/.test(overflowX);

        if (isScrollable) {
            result.push(cur);
        }

        cur = cur.parentElement;
    }

    return result;
}

function currentCellHasBorderNone(editor: any): boolean {
    try {
        const sel: AnySelection = editor.state.selection;

        if (sel?.$anchorCell) {
            const anchorCellPos = sel.$anchorCell.pos;
            const anchorCellNode = editor.state.doc.nodeAt(anchorCellPos);
            return styleHasNoBorder(anchorCellNode?.attrs?.style);
        }

        const { node } = getCurrentCellInfo(editor);
        return styleHasNoBorder(node?.attrs?.style);
    } catch {
        return false;
    }
}

function computeNextCellStyle(existingStyleRaw: unknown): string | null {
    const existingStyle = String(existingStyleRaw || '');

    const hasBorderNone = styleHasNoBorder(existingStyle);

    const cleanedStyle = existingStyle
        .split(';')
        .map((s) => s.trim())
        .filter((s) => {
            if (!s) return false;
            return !/^border(\b|-)/i.test(s);
        })
        .join('; ');

    const next = hasBorderNone
        ? cleanedStyle
        : [cleanedStyle, 'border: none'].filter(Boolean).join('; ');

    const normalized = next.trim();
    return normalized ? normalized : null;
}

export function toggleCellBorder(editor: any): void {
    try {
        const { state, view } = editor;
        const { selection } = state;

        const isCellSelection =
            selection &&
            (selection as AnySelection).$anchorCell &&
            (selection as AnySelection).$headCell;

        if (isCellSelection) {
            const anchorCellPos = (selection as AnySelection).$anchorCell.pos;
            const anchorCellNode = state.doc.nodeAt(anchorCellPos);
            const nextStyle = computeNextCellStyle(anchorCellNode?.attrs?.style);

            editor
                .chain()
                .focus()
                .setCellAttribute('style', nextStyle)
                .run();

            view.focus();
            return;
        }

        const $pos = selection.$anchor;
        let cellPos: number | null = null;

        for (let depth = $pos.depth; depth > 0; depth--) {
            const node = $pos.node(depth);
            if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
                cellPos = $pos.before(depth);
                break;
            }
        }

        if (cellPos === null) {
            return;
        }

        const cellNode = state.doc.nodeAt(cellPos);
        if (!cellNode) {
            return;
        }

        const nextStyle = computeNextCellStyle(cellNode.attrs?.style);

        const tr = state.tr.setNodeMarkup(cellPos, undefined, {
            ...cellNode.attrs,
            style: nextStyle,
        });

        const mappedSel = selection.map(tr.doc, tr.mapping);
        tr.setSelection(mappedSel);

        view.dispatch(tr);
        view.focus();
    } catch {
        // noop
    }
}

function ensureTextCursorInsideCell(editor: any): void {
    try {
        const { state } = editor;
        const sel: AnySelection = state.selection;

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

function makeIcon(iconClass: string): HTMLElement {
    const icon = document.createElement('i');
    icon.className = iconClass;
    return icon;
}

function makeCompactButton(
    iconClass: string,
    title: string,
    onClick: () => void,
    variant: 'normal' | 'danger' | 'primary' = 'normal'
): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = title;
    btn.className = 'tt-table-bubble-btn';

    Object.assign(btn.style, {
        width: '32px',
        height: '32px',
        minWidth: '32px',
        borderRadius: '8px',
        border: variant === 'danger' ? '1px solid #f1b0b7' : '1px solid #d9e2ec',
        background: variant === 'primary' ? '#e8f1ff' : variant === 'danger' ? '#fff5f5' : '#ffffff',
        color: variant === 'danger' ? '#c92a2a' : '#24415d',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'all 120ms ease',
        boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
    });

    btn.appendChild(makeIcon(iconClass));

    btn.addEventListener('mouseenter', (): void => {
        btn.style.background = variant === 'danger' ? '#ffe3e3' : '#f3f7fb';
        btn.style.borderColor = variant === 'danger' ? '#e03131' : '#b8c7d9';
    });

    btn.addEventListener('mouseleave', (): void => {
        btn.style.background = variant === 'primary' ? '#e8f1ff' : variant === 'danger' ? '#fff5f5' : '#ffffff';
        btn.style.borderColor = variant === 'danger' ? '#f1b0b7' : '#d9e2ec';
    });

    btn.addEventListener('mousedown', (e: MouseEvent): void => {
        e.preventDefault();
        e.stopPropagation();
    });

    btn.addEventListener('click', (e: MouseEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
    });

    return btn;
}

function makeDivider(): HTMLDivElement {
    const divider = document.createElement('div');
    Object.assign(divider.style, {
        width: '1px',
        height: '22px',
        background: '#dde6ef',
        margin: '0 2px',
        flex: '0 0 auto',
    });
    return divider;
}

function makeLabel(text: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.textContent = text;
    Object.assign(span.style, {
        fontSize: '12px',
        fontWeight: '600',
        color: '#47617a',
        padding: '0 2px',
        whiteSpace: 'nowrap',
    });
    return span;
}

function setExpanded(root: HTMLDivElement, expanded: boolean): void {
    root.dataset.expanded = expanded ? 'true' : 'false';
    const panel = root.querySelector('.tt-table-bubble-panel') as HTMLDivElement | null;
    const chevron = root.querySelector('.tt-table-bubble-chevron') as HTMLElement | null;

    if (panel) {
        panel.style.display = expanded ? 'flex' : 'none';
    }

    if (chevron) {
        chevron.className = expanded
            ? 'fas fa-chevron-up tt-table-bubble-chevron'
            : 'fas fa-chevron-down tt-table-bubble-chevron';
    }
}

function isExpanded(root: HTMLDivElement): boolean {
    return root.dataset.expanded === 'true';
}

function positionMenuAtTableBottom(editor: any, root: HTMLDivElement): void {
    try {
        const table = getCurrentTableDom(editor);

        if (!table || !editor.isEditable || !isInTable(editor)) {
            root.style.display = 'none';
            return;
        }

        root.style.display = 'flex';
        root.style.position = 'fixed';
        root.style.zIndex = '9999';

        const tableRect = table.getBoundingClientRect();
        const gap = 10;
        const viewportPadding = 8;

        const prevVisibility = root.style.visibility;

        root.style.visibility = 'hidden';
        root.style.left = '0px';
        root.style.top = '0px';

        const menuRect = root.getBoundingClientRect();

        let left = tableRect.left + (tableRect.width / 2) - (menuRect.width / 2);
        let top = tableRect.bottom + gap;

        const maxLeft = Math.max(viewportPadding, window.innerWidth - menuRect.width - viewportPadding);
        const maxTop = Math.max(viewportPadding, window.innerHeight - menuRect.height - viewportPadding);

        left = Math.max(viewportPadding, Math.min(left, maxLeft));
        top = Math.max(viewportPadding, Math.min(top, maxTop));

        root.style.left = `${left}px`;
        root.style.top = `${top}px`;
        root.style.visibility = prevVisibility || 'visible';

        if (!prevVisibility) {
            root.style.visibility = 'visible';
        }
    } catch {
        root.style.display = 'none';
    }
}

export function shouldShowTableBubbleMenu(props: {
    editor: any;
    state: any;
    view: any;
    oldState?: any;
    from: number;
    to: number;
}): boolean {
    try {
        return isInTable(props.editor);
    } catch {
        return false;
    }
}

export function createTableBubbleMenu(editor: any, menu?: HTMLDivElement): HTMLDivElement {
    const root = menu ?? document.createElement('div');
    root.className = 'tiptap-table-bubble-menu';

    Object.assign(root.style, {
        display: 'none',
        position: 'fixed',
        flexDirection: 'column',
        gap: '8px',
        padding: '8px',
        background: '#ffffff',
        border: '1px solid #d9e2ec',
        borderRadius: '12px',
        boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16)',
        minWidth: '280px',
        maxWidth: '720px',
        zIndex: '9999',
        pointerEvents: 'auto',
    });

    root.innerHTML = '';
    root.dataset.expanded = 'false';

    const header = document.createElement('div');
    Object.assign(header.style, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
    });

    const left = document.createElement('div');
    Object.assign(left.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
    });

    const tableBadge = document.createElement('div');
    Object.assign(tableBadge.style, {
        width: '30px',
        height: '30px',
        borderRadius: '8px',
        background: '#e8f1ff',
        color: '#1d4ed8',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
    });
    tableBadge.appendChild(makeIcon('fas fa-table'));

    const titleWrap = document.createElement('div');
    Object.assign(titleWrap.style, {
        display: 'flex',
        flexDirection: 'column',
        lineHeight: '1.1',
    });

    const title = document.createElement('span');
    title.textContent = 'Table tools';
    Object.assign(title.style, {
        fontSize: '13px',
        fontWeight: '700',
        color: '#213547',
    });

    const subtitle = document.createElement('span');
    subtitle.textContent = 'Quick table actions';
    Object.assign(subtitle.style, {
        fontSize: '11px',
        color: '#6b7f93',
        marginTop: '2px',
    });

    titleWrap.appendChild(title);
    titleWrap.appendChild(subtitle);

    left.appendChild(tableBadge);
    left.appendChild(titleWrap);

    const right = document.createElement('div');
    Object.assign(right.style, {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
    });

    const insertTableBtn = makeCompactButton(
        'fas fa-table',
        'Insert Table',
        () => {
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
            setExpanded(root, true);
            setTimeout(() => {
                ensureTextCursorInsideCell(editor);
                positionMenuAtTableBottom(editor, root);
            }, 0);
            editor.commands.focus();
        },
        'primary',
    );

    const toggleBtn = makeCompactButton('fas fa-chevron-down', 'Show / hide table tools', () => {
        setExpanded(root, !isExpanded(root));
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const toggleIcon = toggleBtn.querySelector('i');
    if (toggleIcon) {
        toggleIcon.className = 'fas fa-chevron-down tt-table-bubble-chevron';
    }

    right.appendChild(insertTableBtn);
    right.appendChild(toggleBtn);

    header.appendChild(left);
    header.appendChild(right);

    const panel = document.createElement('div');
    panel.className = 'tt-table-bubble-panel';
    Object.assign(panel.style, {
        display: 'none',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
        paddingTop: '2px',
    });

    const rowAboveBtn = makeCompactButton('fas fa-arrow-up', 'Insert Row Above', () => {
        editor.chain().focus().addRowBefore().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const rowBelowBtn = makeCompactButton('fas fa-arrow-down', 'Insert Row Below', () => {
        editor.chain().focus().addRowAfter().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const deleteRowBtn = makeCompactButton(
        'fas fa-minus',
        'Delete Row',
        () => {
            editor.chain().focus().deleteRow().run();
            setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
            editor.commands.focus();
        },
        'danger',
    );

    const colLeftBtn = makeCompactButton('fas fa-arrow-left', 'Insert Column Left', () => {
        editor.chain().focus().addColumnBefore().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const colRightBtn = makeCompactButton('fas fa-arrow-right', 'Insert Column Right', () => {
        editor.chain().focus().addColumnAfter().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const deleteColBtn = makeCompactButton(
        'fas fa-minus-circle',
        'Delete Column',
        () => {
            editor.chain().focus().deleteColumn().run();
            setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
            editor.commands.focus();
        },
        'danger',
    );

    const mergeBtn = makeCompactButton('fas fa-object-group', 'Merge Cells', () => {
        editor.chain().focus().mergeCells().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const splitBtn = makeCompactButton('fas fa-th-large', 'Split Cell', () => {
        editor.chain().focus().splitCell().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const headerBtn = makeCompactButton('fas fa-heading', 'Toggle Header Cell', () => {
        editor.chain().focus().toggleHeaderCell().run();
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const borderBtn = makeCompactButton('fas fa-border-all', 'Toggle Cell Border', () => {
        toggleCellBorder(editor);
        setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
        editor.commands.focus();
    });

    const deleteTableBtn = makeCompactButton(
        'fas fa-trash',
        'Delete Table',
        () => {
            editor.chain().focus().deleteTable().run();
            setTimeout(() => positionMenuAtTableBottom(editor, root), 0);
            editor.commands.focus();
        },
        'danger',
    );

    panel.appendChild(makeLabel('Rows'));
    panel.appendChild(rowAboveBtn);
    panel.appendChild(rowBelowBtn);
    panel.appendChild(deleteRowBtn);

    panel.appendChild(makeDivider());

    panel.appendChild(makeLabel('Columns'));
    panel.appendChild(colLeftBtn);
    panel.appendChild(colRightBtn);
    panel.appendChild(deleteColBtn);

    panel.appendChild(makeDivider());

    panel.appendChild(makeLabel('Cells'));
    panel.appendChild(mergeBtn);
    panel.appendChild(splitBtn);
    panel.appendChild(headerBtn);
    panel.appendChild(borderBtn);

    panel.appendChild(makeDivider());
    panel.appendChild(deleteTableBtn);

    root.appendChild(header);
    root.appendChild(panel);

    const updateState = (): void => {
        const inTable = isInTable(editor);
        const multiCell = isMultiCellSelection(editor);
        const borderOff = currentCellHasBorderNone(editor);

        root.style.display = inTable && editor.isEditable ? 'flex' : 'none';

        mergeBtn.style.display = multiCell ? 'inline-flex' : 'none';
        splitBtn.style.display = inTable ? 'inline-flex' : 'none';

        borderBtn.title = borderOff ? 'Restore Cell Border' : 'Remove Cell Border';

        const borderIcon = borderBtn.querySelector('i');
        if (borderIcon) {
            borderIcon.className = borderOff ? 'fas fa-border-all' : 'fas fa-border-none';
        }

        if (multiCell) {
            title.textContent = 'Table selection';
        } else {
            title.textContent = 'Table tools';
        }
    };

    const refresh = (): void => {
        updateState();

        if (isInTable(editor) && editor.isEditable) {
            positionMenuAtTableBottom(editor, root);
        } else {
            root.style.display = 'none';
        }
    };

    editor.on('selectionUpdate', refresh);
    editor.on('update', refresh);
    editor.on('focus', refresh);
    editor.on('blur', refresh);

    editor.on('transaction', ({ transaction }: any): void => {
        if (transaction.selectionSet || transaction.docChanged) {
            refresh();
        }
    });

    const scrollParents = getScrollParents(editor?.view?.dom || null);
    const onScrollOrResize = (): void => refresh();

    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);

    scrollParents.forEach((el) => {
        el.addEventListener('scroll', onScrollOrResize);
    });

    const oldDestroy = (root as any)._destroyTableBubble;
    if (typeof oldDestroy === 'function') {
        oldDestroy();
    }

    (root as any)._destroyTableBubble = (): void => {
        window.removeEventListener('resize', onScrollOrResize);
        window.removeEventListener('scroll', onScrollOrResize, true);

        scrollParents.forEach((el) => {
            el.removeEventListener('scroll', onScrollOrResize);
        });

        editor.off?.('selectionUpdate', refresh);
        editor.off?.('update', refresh);
        editor.off?.('focus', refresh);
        editor.off?.('blur', refresh);
    };

    setTimeout(refresh, 0);

    return root;
}