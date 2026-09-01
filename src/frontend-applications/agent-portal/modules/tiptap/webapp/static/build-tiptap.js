(function () {
    function pick(mod, named) {
        if (!mod) return mod;

        if (mod.extend || mod.configure || mod.create) return mod;

        if (mod.default && (mod.default.extend || mod.default.configure || mod.default.create)) {
            return mod.default;
        }

        if (
            mod.default &&
            mod.default.default &&
            (mod.default.default.extend || mod.default.default.configure || mod.default.default.create)
        ) {
            return mod.default.default;
        }

        if (named && mod[named] && (mod[named].extend || mod[named].configure || mod[named].create)) {
            return mod[named];
        }

        if (
            named &&
            mod.default &&
            mod.default[named] &&
            (mod.default[named].extend || mod.default[named].configure || mod.default[named].create)
        ) {
            return mod.default[named];
        }

        return mod.default || (named ? mod[named] : mod);
    }

    // --- Tiptap core ---
    const core = require('@tiptap/core');
    const Editor = pick(core, 'Editor');
    const Node = pick(core, 'Node');
    const Mark = pick(core, 'Mark');
    const mergeAttributes = core.mergeAttributes || (core.default && core.default.mergeAttributes);

    // --- ProseMirror deps ---
    const { NodeSelection } = require('@tiptap/pm/state');
    const pmView = require('@tiptap/pm/view');

    const serializeForClipboard =
        pmView && typeof pmView.serializeForClipboard === 'function' ? pmView.serializeForClipboard : null;

    // --- Official extensions ---
    const StarterKit = pick(require('@tiptap/starter-kit'), 'StarterKit');
    const Underline = pick(require('@tiptap/extension-underline'), 'Underline');
    const Placeholder = pick(require('@tiptap/extension-placeholder'), 'Placeholder');
    const TableBase = pick(require('@tiptap/extension-table'), 'Table');
    const TableRow = pick(require('@tiptap/extension-table-row'), 'TableRow');
    const TableCellBase = pick(require('@tiptap/extension-table-cell'), 'TableCell');
    const TableHeaderBase = pick(require('@tiptap/extension-table-header'), 'TableHeader');
    const FloatingMenu = pick(require('@tiptap/extension-floating-menu'), 'FloatingMenu');
    const BubbleMenu = pick(require('@tiptap/extension-bubble-menu'), 'BubbleMenu');
    const TextStyleBase = pick(require('@tiptap/extension-text-style'), 'TextStyle');
    const Mention = pick(require('@tiptap/extension-mention'), 'Mention');
    const HighlightBase = pick(require('@tiptap/extension-highlight'), 'Highlight');
    const TextAlign = pick(require('@tiptap/extension-text-align'), 'TextAlign');
    const Color = pick(require('@tiptap/extension-color'), 'Color');
    const Paragraph = pick(require('@tiptap/extension-paragraph'), 'Paragraph');
    const BoldBase = pick(require('@tiptap/extension-bold'), 'Bold');
    const LinkBase = pick(require('@tiptap/extension-link'), 'Link');

    function assertHasExtend(name, x) {
        if (!x || typeof x.extend !== 'function') {
            console.error(`[tiptap build] ${name} is not an extension`, x);
            throw new Error(`${name} is not an extension (extend missing)`);
        }
    }

    assertHasExtend('BoldBase', BoldBase);
    assertHasExtend('HighlightBase', HighlightBase);
    assertHasExtend('TextStyleBase', TextStyleBase);
    assertHasExtend('Paragraph', Paragraph);
    assertHasExtend('TableBase', TableBase);
    assertHasExtend('TableCellBase', TableCellBase);
    assertHasExtend('TableHeaderBase', TableHeaderBase);

    function readCssPropFromStyleAttr(element, propName) {
        try {
            const styleAttr = (element.getAttribute && element.getAttribute('style')) || '';
            if (!styleAttr) return null;
            const re = new RegExp(`(?:^|;)\\s*${propName}\\s*:\\s*([^;]+)`, 'i');
            const m = styleAttr.match(re);
            if (!m) return null;
            return m[1].trim();
        } catch {
            return null;
        }
    }

    const Link = LinkBase.configure({
        HTMLAttributes: {
            rel: 'noopener noreferrer',
            target: '_blank',
            class: 'custom-link-class',
        },
    });

    // --- Custom marks ---
    const Subscript = Mark.create({
        name: 'subscript',
        parseHTML() {
            return [{ tag: 'sub' }, { style: 'vertical-align=sub' }];
        },
        renderHTML({ HTMLAttributes }) {
            return ['sub', mergeAttributes(HTMLAttributes), 0];
        },
        addCommands() {
            return {
                toggleSubscript:
                    () =>
                        ({ commands }) =>
                            commands.toggleMark('subscript'),
            };
        },
        addKeyboardShortcuts() {
            return {
                'Mod-,': () => this.editor.commands.toggleSubscript(),
            };
        },
    });

    const Superscript = Mark.create({
        name: 'superscript',
        parseHTML() {
            return [{ tag: 'sup' }, { style: 'vertical-align=super' }];
        },
        renderHTML({ HTMLAttributes }) {
            return ['sup', mergeAttributes(HTMLAttributes), 0];
        },
        addCommands() {
            return {
                toggleSuperscript:
                    () =>
                        ({ commands }) =>
                            commands.toggleMark('superscript'),
            };
        },
        addKeyboardShortcuts() {
            return {
                'Mod-.': () => this.editor.commands.toggleSuperscript(),
            };
        },
    });

    const Bold = BoldBase.extend({ excludes: '' });

    const Highlight = HighlightBase.extend({
        excludes: '',
        addAttributes() {
            return {
                color: {
                    default: null,
                    parseHTML: element => element.style?.backgroundColor || null,
                    renderHTML: attributes => {
                        if (!attributes.color) return { style: 'color: inherit' };
                        return { style: `background-color: ${attributes.color}; color: inherit` };
                    },
                },
            };
        },
        priority: 90,
    });

    const CustomParagraph = Paragraph.extend({
        addAttributes() {
            return {
                ...this.parent?.(),
                textAlign: {
                    default: null,
                    parseHTML: el => el.style.textAlign || null,
                    renderHTML: attrs => (attrs.textAlign ? { style: `text-align:${attrs.textAlign}` } : {}),
                },
                style: {
                    default: null,
                    parseHTML: el => {
                        const raw = el.getAttribute('style') || '';
                        const cleaned = raw
                            .split(';')
                            .map(s => s.trim())
                            .filter(s => s && !/^text-align\s*:/i.test(s))
                            .join('; ');
                        return cleaned || null;
                    },
                    renderHTML: attrs => {
                        const parts = (attrs.style ? attrs.style.split(';') : [])
                            .map(s => s.trim())
                            .filter(s => s && !/^text-align\s*:/i.test(s));
                        if (attrs.textAlign) parts.push(`text-align:${attrs.textAlign}`);
                        return parts.length ? { style: parts.join('; ') } : {};
                    },
                },
            };
        },
        addOptions() {
            return { ...(this.parent?.() || {}), marks: '_' };
        },
    });

    const TextStyle = TextStyleBase.extend({
        addAttributes() {
            const parentAttrs = this.parent?.() || {};
            return {
                ...parentAttrs,
                fontFamily: {
                    default: null,
                    parseHTML: el => {
                        const v = readCssPropFromStyleAttr(el, 'font-family');
                        return v ? v.replace(/['"]/g, '') : null;
                    },
                },
                fontSize: {
                    default: null,
                    parseHTML: el => {
                        const v = readCssPropFromStyleAttr(el, 'font-size');
                        if (!v) return null;
                        const m =
                            String(v).trim().match(/^([0-9.]+)\s*px$/i) || String(v).trim().match(/^([0-9.]+)$/);
                        return m ? m[1] : null;
                    },
                },
            };
        },

        renderHTML({ HTMLAttributes }) {
            const attrs = { ...HTMLAttributes };
            const styleParts = [];

            const existing = (attrs.style || '').trim();
            if (existing) styleParts.push(existing.replace(/;?\s*$/, ''));

            const ff = attrs.fontFamily;
            if (ff) styleParts.push(`font-family:${ff}`);

            const fs = attrs.fontSize;
            if (fs) {
                const css = /^\d+(\.\d+)?(px|em|rem|%)$/i.test(fs) ? fs : `${fs}px`;
                styleParts.push(`font-size:${css}`);
            }

            delete attrs.fontFamily;
            delete attrs.fontSize;

            const style = styleParts.join('; ');
            if (style) attrs.style = style;
            else delete attrs.style;

            return ['span', attrs, 0];
        },

        addCommands() {
            const parent = this.parent?.() || {};
            return {
                ...parent,
                setFontFamily: font => ({ chain }) => chain().setMark('textStyle', { fontFamily: font }).run(),
                unsetFontFamily: () => ({ chain }) => chain().setMark('textStyle', { fontFamily: null }).run(),
                setFontSize: size => ({ chain }) => {
                    const v = typeof size === 'number' ? String(size) : String(size).trim();
                    return chain().setMark('textStyle', { fontSize: v }).run();
                },
                unsetFontSize: () => ({ chain }) => chain().setMark('textStyle', { fontSize: null }).run(),
                clearTypography: () => ({ chain, commands }) => {
                    const ch = chain().setMark('textStyle', {
                        fontFamily: null,
                        fontSize: null,
                        color: null,
                    });
                    if (commands.unsetColor) ch.unsetColor();
                    return ch.unsetMark('textStyle').run();
                },
            };
        },
    });

    const ResizableImage = Node.create({
        name: 'resizableImage',
        inline: true,
        group: 'inline',
        atom: true,
        draggable: true,
        selectable: true,

        addAttributes() {
            const parseWidth = el => {
                const dataW = el?.getAttribute?.('data-width');
                const styleW = el?.style?.width?.replace('px', '');
                const attrW = el?.getAttribute?.('width');
                const v = dataW || styleW || attrW;
                const n = v ? parseInt(v, 10) : 300;
                return Number.isFinite(n) ? n : 300;
            };

            const parseAlign = el => el?.getAttribute?.('data-align') || 'left';

            const parseGif = el => {
                const img = el?.tagName?.toLowerCase?.() === 'img' ? el : el?.querySelector?.('img');
                const src = (img?.getAttribute?.('src') || '').trim();
                return (
                    /^data:image\/gif/i.test(src) ||
                    /\.gif(\?|$)/i.test(src) ||
                    img?.getAttribute?.('data-gif') === '1'
                );
            };

            return {
                src: { default: null },
                alt: { default: null },
                title: { default: null },
                width: { default: 300, parseHTML: parseWidth },
                align: { default: 'left', parseHTML: parseAlign },
                isGif: { default: false, parseHTML: parseGif },
            };
        },

        parseHTML() {
            return [
                {
                    tag: 'img[src]',
                    getAttrs: el => {
                        const src = (el.getAttribute('src') || '').trim();
                        if (!src) return false;

                        const dataW = el.getAttribute('data-width');
                        const styleW = el.style?.width?.replace('px', '');
                        const attrW = el.getAttribute('width');
                        const width = parseInt(dataW || styleW || attrW || '300', 10);

                        const align = el.getAttribute('data-align') || 'left';

                        const isGif = /^data:image\/gif/i.test(src) || /\.gif(\?|$)/i.test(src) || el.getAttribute('data-gif') === '1';

                        return {
                            src,
                            alt: el.getAttribute('alt') || null,
                            title: el.getAttribute('title') || null,
                            width: Number.isFinite(width) ? width : 300,
                            align,
                            isGif,
                        };
                    },
                },

                {
                    tag: 'span[data-type="resizable-image-wrapper"]',
                    getAttrs: el => {
                        const img = el.querySelector('img');
                        if (!img) return false;

                        const src = (img.getAttribute('src') || '').trim();
                        if (!src) return false;

                        const dataW = img.getAttribute('data-width');
                        const styleW = img.style?.width?.replace('px', '');
                        const attrW = img.getAttribute('width');
                        const width = parseInt(dataW || styleW || attrW || '300', 10);

                        const align = el.getAttribute('data-align') || img.getAttribute('data-align') || 'left';

                        const isGif =
                            /^data:image\/gif/i.test(src) || /\.gif(\?|$)/i.test(src) || img.getAttribute('data-gif') === '1';

                        return {
                            src,
                            alt: img.getAttribute('alt') || null,
                            title: img.getAttribute('title') || null,
                            width: Number.isFinite(width) ? width : 300,
                            align,
                            isGif,
                        };
                    },
                },
            ];
        },

        renderHTML({ node }) {
            const { src, alt, title, width, align, isGif } = node.attrs;

            const alignStyle =
                align === 'center'
                    ? 'display:block;margin-left:auto;margin-right:auto;'
                    : align === 'right'
                        ? 'display:block;margin-left:auto;margin-right:0;'
                        : 'display:block;margin-left:0;margin-right:auto;';

            const attrs = {
                src,
                alt: alt || null,
                title: title || null,
                width: String(width || 300),
                'data-width': String(width || 300),
                'data-align': align || 'left',
                style: `max-width:100%;width:${width || 300}px;${alignStyle}`,
                ...(isGif ? { 'data-gif': '1' } : {}),
            };

            return ['img', attrs];
        },

        addNodeView() {
            return ({ node, editor, getPos, updateAttributes }) => {
                const outer = document.createElement('span');
                outer.style.display = 'inline-block';
                outer.style.position = 'relative';
                outer.style.verticalAlign = 'baseline';
                outer.setAttribute('data-type', 'resizable-image-wrapper');
                outer.setAttribute('data-align', node.attrs.align || 'left');
                outer.draggable = true;

                const wrap = document.createElement('div');
                wrap.style.position = 'relative';
                wrap.style.display = 'inline-block';
                wrap.contentEditable = 'false';

                const img = document.createElement('img');
                img.src = node.attrs.src || '';
                img.alt = node.attrs.alt || '';
                img.title = node.attrs.title || '';
                img.style.maxWidth = '100%';
                img.style.display = 'block';
                img.style.width = `${node.attrs.width || 300}px`;
                img.setAttribute('data-width', String(node.attrs.width || 300));
                img.setAttribute('data-align', node.attrs.align || 'left');
                if (node.attrs.isGif) img.setAttribute('data-gif', '1');
                img.draggable = false;

                wrap.appendChild(img);
                outer.appendChild(wrap);

                const commitWidth = w => {
                    const nextW = Math.max(50, Math.round(Number(w) || 300));
                    img.style.width = `${nextW}px`;
                    img.setAttribute('data-width', String(nextW));

                    if (typeof updateAttributes === 'function') {
                        try {
                            updateAttributes({ width: nextW });
                            return;
                        } catch {
                            // fallback below
                        }
                    }

                    try {
                        const pos = typeof getPos === 'function' ? getPos() : null;
                        if (pos != null) {
                            const tr = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, width: nextW });
                            editor.view.dispatch(tr);
                        }
                    } catch {
                        // noop
                    }
                };

                if (editor.isEditable) {
                    wrap.style.border = '1px dashed lightgray';
                    wrap.style.padding = '4px';

                    const createHandle = cursor => {
                        const h = document.createElement('div');
                        Object.assign(h.style, {
                            position: 'absolute',
                            width: '10px',
                            height: '10px',
                            background: 'white',
                            border: '1px solid #aaa',
                            cursor,
                            zIndex: '10',
                        });

                        let startX = 0;
                        let startWidth = 0;

                        const onMove = e2 => {
                            const dx = e2.clientX - startX;
                            const sign = cursor.includes('e') ? 1 : -1;
                            const newWidth = Math.max(50, Math.round(startWidth + dx * sign));
                            img.style.width = `${newWidth}px`;
                            img.setAttribute('data-width', String(newWidth));
                        };

                        const onUp = () => {
                            window.removeEventListener('mousemove', onMove);
                            window.removeEventListener('mouseup', onUp);
                            const finalWidth = parseInt(img.style.width, 10) || node.attrs.width || 300;
                            commitWidth(finalWidth);
                        };

                        h.addEventListener('mousedown', e => {
                            e.preventDefault();
                            startX = e.clientX;
                            startWidth = img.offsetWidth;
                            window.addEventListener('mousemove', onMove);
                            window.addEventListener('mouseup', onUp);
                        });

                        return h;
                    };

                    const corners = [
                        { cursor: 'nwse-resize', left: '-5px', top: '-5px' },
                        { cursor: 'nesw-resize', right: '-5px', top: '-5px' },
                        { cursor: 'nesw-resize', left: '-5px', bottom: '-5px' },
                        { cursor: 'nwse-resize', right: '-5px', bottom: '-5px' },
                    ];

                    corners.forEach(style => {
                        const handle = createHandle(style.cursor);
                        Object.assign(handle.style, style);
                        wrap.appendChild(handle);
                    });
                }

                outer.addEventListener('dragstart', event => {
                    const view = editor.view;
                    const pos = typeof getPos === 'function' ? getPos() : null;
                    if (pos == null || !view) return;

                    const state = view.state;
                    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));

                    const slice = view.state.selection.content();

                    if (event.dataTransfer) {
                        event.dataTransfer.clearData();

                        if (serializeForClipboard) {
                            const { dom, text } = serializeForClipboard(view, slice);
                            // dom is a DocumentFragment in PM; use its firstElementChild/innerHTML safely
                            const html = dom?.innerHTML || (dom?.firstChild && dom.firstChild.outerHTML) || '';
                            if (html) event.dataTransfer.setData('text/html', html);
                            if (text) event.dataTransfer.setData('text/plain', text);
                        } else {
                            // Fallback: at least allow moving without crashing if PM helper isn't available.
                            event.dataTransfer.setData('text/plain', img.alt || img.title || 'image');
                        }

                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.dropEffect = 'move';
                    }

                    view.dragging = { slice, move: true };
                });

                const update = updatedNode => {
                    if (updatedNode.type.name !== 'resizableImage') return false;

                    img.src = updatedNode.attrs.src || '';
                    img.alt = updatedNode.attrs.alt || '';
                    img.title = updatedNode.attrs.title || '';
                    img.style.width = `${updatedNode.attrs.width || 300}px`;
                    img.setAttribute('data-width', String(updatedNode.attrs.width || 300));
                    img.setAttribute('data-align', updatedNode.attrs.align || 'left');

                    if (updatedNode.attrs.isGif) img.setAttribute('data-gif', '1');
                    else img.removeAttribute('data-gif');

                    outer.setAttribute('data-align', updatedNode.attrs.align || 'left');

                    node = updatedNode;
                    return true;
                };

                return { dom: outer, contentDOM: null, update };
            };
        },
    });

    const TableCell = TableCellBase.extend({
        addAttributes() {
            return {
                ...this.parent?.(),
                style: {
                    default: null,
                    parseHTML: element => element.getAttribute('style'),
                    renderHTML: attributes => (attributes.style ? { style: attributes.style } : {}),
                },
            };
        },
    });

    const TableHeader = TableHeaderBase.extend({
        addAttributes() {
            return {
                ...this.parent?.(),
                style: {
                    default: null,
                    parseHTML: element => element.getAttribute('style'),
                    renderHTML: attributes => (attributes.style ? { style: attributes.style } : {}),
                },
            };
        },
    });

    const Table = TableBase.extend({
        renderHTML({ HTMLAttributes }) {
            const existingClass = HTMLAttributes.class || '';
            return ['table', { ...HTMLAttributes, class: `tiptap-table ${existingClass}`.trim() }, 0];
        },
    });

    const api = {
        StarterKit,
        TextStyle,
        Editor,
        Underline,
        Link,
        Placeholder,
        Table,
        TableRow,
        TableCell,
        TableHeader,
        FloatingMenu,
        BubbleMenu,
        TextAlign,
        Color,
        Mention,
        Highlight,
        ResizableImage,
        CustomParagraph,
        Bold,
        Subscript,
        Superscript,
    };

    if (typeof window !== 'undefined') window.Tiptap = api;
    if (typeof globalThis !== 'undefined') globalThis.Tiptap = api;
})();