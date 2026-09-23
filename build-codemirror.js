/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

// Bundle-Entry fuer lasso.
//
// CodeMirror 6 ist ESM-only ("type": "module", main -> dist/index.cjs).
// lasso hat weder einen Dependency-Type-Handler fuer ".cjs" noch einen
// ESM-Parser und bricht mit "Dependency of type cjs is not supported" ab.
// Deshalb wird CM6 vorab per esbuild zu einem IIFE-Bundle kompiliert und als
// statisches .js (static/codemirror6/codemirror6.min.js) in der
// application/index.marko eingebunden - dasselbe Muster, das dieses Repo
// bereits fuer @tiptap/* und prosemirror-* verwendet.
//
// Build: npm run build-codemirror   (muss VOR gulp/lasso laufen)
//
// WICHTIG: Nur hier exportierte Symbole sind im Bundle verfuegbar
// (Tree-Shaking). Diese Liste, ICodeMirrorBundle und
// REQUIRED_BUNDLE_SYMBOLS in core/CodeMirrorBundle.ts MUESSEN synchron
// erweitert werden. Ein vergessener Rebuild faellt erst zur Laufzeit auf -
// validateBundle() meldet dann die fehlenden Symbole.

export { EditorState, Compartment } from '@codemirror/state';

export {
    EditorView,
    keymap,
    lineNumbers,
    drawSelection,
    highlightActiveLine,
    highlightSpecialChars,
    placeholder as editorPlaceholder
} from '@codemirror/view';

export {
    foldGutter,
    foldKeymap,
    StreamLanguage,
    defaultHighlightStyle,
    syntaxHighlighting
} from '@codemirror/language';

// Ohne history()/defaultKeymap/historyKeymap gibt es kein Undo und keine
// Standard-Tastaturbindung. CM5 lieferte beides implizit ueber fromTextArea.
export { defaultKeymap, history, historyKeymap } from '@codemirror/commands';

export {
    autocompletion,
    completionKeymap,
    closeBrackets
} from '@codemirror/autocomplete';

export { sql } from '@codemirror/lang-sql';
export { javascript } from '@codemirror/lang-javascript';

// JSON ist in CM6 ein eigenes Paket. In CM5 lief es ueber den
// javascript-Mode mit { json: true }; diese Option existiert in CM6 nicht.
export { json } from '@codemirror/lang-json';

// Fuer Perl und YAML existieren keine eigenen @codemirror/lang-* Pakete
// (@codemirror/lang-perl gibt es nicht). Beide werden als StreamParser aus
// legacy-modes portiert und mit StreamLanguage.define() gewrappt.
export { perl } from '@codemirror/legacy-modes/mode/perl';
export { yaml } from '@codemirror/legacy-modes/mode/yaml';