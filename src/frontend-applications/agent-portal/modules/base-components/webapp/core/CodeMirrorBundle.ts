/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/* eslint-disable @typescript-eslint/naming-convention */
/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

/**
 * Zugriff auf das CodeMirror-6-IIFE-Bundle.
 *
 * `typeof import(...)` liefert die Original-Typen, ohne dass TypeScript das
 * ESM-Paket zur Laufzeit aufloest - lasso koennte es nicht bauen.
 *
 * Diese Schnittstelle und build-codemirror.js muessen synchron erweitert
 * werden. validateBundle() prueft zur Laufzeit, ob das Artefakt zur
 * Schnittstelle passt.
 */
export interface ICodeMirrorBundle {
    EditorState: typeof import('@codemirror/state').EditorState;
    Compartment: typeof import('@codemirror/state').Compartment;

    EditorView: typeof import('@codemirror/view').EditorView;
    keymap: typeof import('@codemirror/view').keymap;
    lineNumbers: typeof import('@codemirror/view').lineNumbers;
    drawSelection: typeof import('@codemirror/view').drawSelection;
    highlightActiveLine: typeof import('@codemirror/view').highlightActiveLine;
    highlightSpecialChars: typeof import('@codemirror/view').highlightSpecialChars;
    editorPlaceholder: typeof import('@codemirror/view').placeholder;
    /**
     * Attribute fuer .cm-content (das fokussierbare Element).
     * Zwingend fuer BITV: ueber diese Facet wird tabindex gesetzt, damit ein
     * read-only Editor per TAB erreichbar bleibt.
     */
    contentAttributes: typeof import('@codemirror/view').EditorView.contentAttributes;
    /** Attribute fuer den Editor-Root (.cm-editor). */
    editorAttributes: typeof import('@codemirror/view').EditorView.editorAttributes;

    foldGutter: typeof import('@codemirror/language').foldGutter;
    foldKeymap: typeof import('@codemirror/language').foldKeymap;
    StreamLanguage: typeof import('@codemirror/language').StreamLanguage;
    defaultHighlightStyle: typeof import('@codemirror/language').defaultHighlightStyle;
    syntaxHighlighting: typeof import('@codemirror/language').syntaxHighlighting;

    defaultKeymap: typeof import('@codemirror/commands').defaultKeymap;
    history: typeof import('@codemirror/commands').history;
    historyKeymap: typeof import('@codemirror/commands').historyKeymap;

    autocompletion: typeof import('@codemirror/autocomplete').autocompletion;
    completionKeymap: typeof import('@codemirror/autocomplete').completionKeymap;
    closeBrackets: typeof import('@codemirror/autocomplete').closeBrackets;

    sql: typeof import('@codemirror/lang-sql').sql;
    javascript: typeof import('@codemirror/lang-javascript').javascript;
    json: typeof import('@codemirror/lang-json').json;
    perl: import('@codemirror/language').StreamParser<unknown>;
    yaml: import('@codemirror/language').StreamParser<unknown>;
}

declare global {
    // eslint-disable-next-line no-var
    var KIXCodeMirror: ICodeMirrorBundle | undefined;
}

export type CodeMirrorEditorView = import('@codemirror/view').EditorView;
export type CodeMirrorCompartment = import('@codemirror/state').Compartment;
export type CodeMirrorExtension = import('@codemirror/state').Extension;
export type CodeMirrorKeyBinding = import('@codemirror/view').KeyBinding;

const LOG_PREFIX = '[CodeMirrorBundle]';

/**
 * Symbole, die das Bundle zwingend liefern muss. Fehlt eines, ist der Editor
 * nicht sinnvoll betreibbar.
 */
const REQUIRED_BUNDLE_SYMBOLS: readonly string[] = [
    'EditorState',
    'Compartment',
    'EditorView',
    'keymap',
    'lineNumbers',
    'highlightSpecialChars',
    'drawSelection',
    'editorPlaceholder',
    'defaultHighlightStyle',
    'syntaxHighlighting',
    'StreamLanguage',
    'defaultKeymap',
    'history',
    'historyKeymap',
    'autocompletion',
    'completionKeymap',
    'closeBrackets'
];

/**
 * Sprach-Pakete sind optional: fehlt eines, faellt die betroffene Sprache auf
 * Plain Text zurueck, der Editor selbst bleibt funktionsfaehig.
 */
const OPTIONAL_BUNDLE_SYMBOLS: readonly string[] = [
    'sql',
    'javascript',
    'json',
    'perl',
    'yaml',
    'foldGutter',
    'foldKeymap',
    'highlightActiveLine'
];

let bundleValidated = false;

function collectMissing(bundle: ICodeMirrorBundle, symbols: readonly string[]): string[] {
    const record = bundle as unknown as Record<string, unknown>;
    return symbols.filter((symbol) => typeof record[symbol] === 'undefined');
}

/**
 * Prueft das Bundle einmalig auf Vollstaendigkeit.
 *
 * Ohne diese Pruefung laeuft ein unvollstaendiger Rebuild bis zum ersten
 * fehlenden Symbol und bricht dann mit einer nichtssagenden Meldung wie
 * "cm.history is not a function" ab.
 */
function validateBundle(bundle: ICodeMirrorBundle): void {
    if (bundleValidated) {
        return;
    }
    bundleValidated = true;

    const missingRequired = collectMissing(bundle, REQUIRED_BUNDLE_SYMBOLS);
    if (missingRequired.length) {
        console.error(
            `${LOG_PREFIX} Bundle ist unvollstaendig. Fehlende Symbole: ${missingRequired.join(', ')}`
        );
    }

    const missingOptional = collectMissing(bundle, OPTIONAL_BUNDLE_SYMBOLS);
    if (missingOptional.length) {
        console.warn(
            `${LOG_PREFIX} ${missingOptional.join(', ')}.`
        );
    }
}

/**
 * Liefert das Bundle, oder null wenn das Script nicht geladen wurde.
 *
 * Aufrufer MUESSEN den null-Fall behandeln und degradieren (z. B. auf eine
 * native Textarea oder ein <pre>), statt die Seite crashen zu lassen.
 */
export function getCodeMirror(): ICodeMirrorBundle | null {
    if (typeof KIXCodeMirror === 'undefined' || !KIXCodeMirror) {
        return null;
    }

    validateBundle(KIXCodeMirror);
    return KIXCodeMirror;
}