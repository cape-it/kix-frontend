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

import type { ICodeMirrorBundle, CodeMirrorExtension } from './CodeMirrorBundle';

/** SQL-Schema fuer Autocomplete: { "<table>": ["<column>", ...] } */
export type SqlSchemaConfig = Record<string, string[]>;

export enum CodeMirrorLanguageId {
    SQL = 'sql',
    JSON = 'json',
    JAVASCRIPT = 'javascript',
    TYPESCRIPT = 'typescript',
    JSX = 'jsx',
    TSX = 'tsx',
    PERL = 'perl',
    YAML = 'yaml'
}

/**
 * Abbildung der in KIX-Form-Konfigurationen persistierten LANGUAGE-Werte
 * (CM5-Mode-Strings und MIME-Varianten) auf CM6-Sprach-IDs.
 *
 * Bewusst eine Map statt eines Objekt-Literals: ein Lookup auf einem Literal
 * wuerde fuer 'toString', 'constructor' oder '__proto__' die geerbte
 * Object.prototype-Methode zurueckgeben statt undefined.
 */
const LANGUAGE_ALIASES: ReadonlyMap<string, CodeMirrorLanguageId> =
    new Map<string, CodeMirrorLanguageId>([
        ['sql', CodeMirrorLanguageId.SQL],
        ['text/x-sql', CodeMirrorLanguageId.SQL],
        ['application/sql', CodeMirrorLanguageId.SQL],

        ['json', CodeMirrorLanguageId.JSON],
        ['text/json', CodeMirrorLanguageId.JSON],
        ['application/json', CodeMirrorLanguageId.JSON],

        ['js', CodeMirrorLanguageId.JAVASCRIPT],
        ['javascript', CodeMirrorLanguageId.JAVASCRIPT],
        ['text/javascript', CodeMirrorLanguageId.JAVASCRIPT],
        ['application/javascript', CodeMirrorLanguageId.JAVASCRIPT],

        ['ts', CodeMirrorLanguageId.TYPESCRIPT],
        ['typescript', CodeMirrorLanguageId.TYPESCRIPT],
        ['text/typescript', CodeMirrorLanguageId.TYPESCRIPT],
        ['application/typescript', CodeMirrorLanguageId.TYPESCRIPT],

        ['jsx', CodeMirrorLanguageId.JSX],
        ['text/jsx', CodeMirrorLanguageId.JSX],

        ['tsx', CodeMirrorLanguageId.TSX],
        ['text/tsx', CodeMirrorLanguageId.TSX],

        ['perl', CodeMirrorLanguageId.PERL],
        ['text/x-perl', CodeMirrorLanguageId.PERL],

        ['yml', CodeMirrorLanguageId.YAML],
        ['yaml', CodeMirrorLanguageId.YAML],
        ['text/x-yaml', CodeMirrorLanguageId.YAML],
        ['application/x-yaml', CodeMirrorLanguageId.YAML]
    ]);

/**
 * Normalisiert einen konfigurierten Sprachwert auf eine CM6-Sprach-ID.
 *
 * Reine Funktion: ohne DOM, ohne Bundle, ohne Services - damit unit-testbar.
 *
 * @returns Sprach-ID oder null, wenn keine Unterstuetzung existiert.
 */
export function resolveLanguageId(language?: string | null): CodeMirrorLanguageId | null {
    if (typeof language !== 'string') {
        return null;
    }

    const key = language.trim().toLowerCase();
    if (!key) {
        return null;
    }

    const resolved = LANGUAGE_ALIASES.get(key);
    if (!resolved) {
        console.warn(
            `[CodeMirrorLanguage] Keine CodeMirror-6-Unterstuetzung fuer "${language}", ` +
            'Inhalt wird als Plain Text dargestellt.'
        );
        return null;
    }

    return resolved;
}

/**
 * Erzeugt die LanguageSupport-Extension fuer eine Sprach-ID.
 *
 * @param cm         Bundle (muss geladen sein)
 * @param languageId Aufgeloeste Sprach-ID; null = Plain Text
 * @param sqlSchema  Optionales SQL-Schema fuer Autocomplete
 */
export function buildLanguageExtension(
    cm: ICodeMirrorBundle,
    languageId: CodeMirrorLanguageId | null,
    sqlSchema?: SqlSchemaConfig | null
): CodeMirrorExtension {
    if (!cm || !languageId) {
        return [];
    }

    switch (languageId) {
        case CodeMirrorLanguageId.SQL:
            return typeof cm.sql === 'function'
                ? cm.sql(sqlSchema ? { schema: sqlSchema } : {})
                : [];
        case CodeMirrorLanguageId.JSON:
            return typeof cm.json === 'function' ? cm.json() : [];
        case CodeMirrorLanguageId.JAVASCRIPT:
            return typeof cm.javascript === 'function' ? cm.javascript() : [];
        case CodeMirrorLanguageId.TYPESCRIPT:
            return typeof cm.javascript === 'function'
                ? cm.javascript({ typescript: true })
                : [];
        case CodeMirrorLanguageId.JSX:
            return typeof cm.javascript === 'function'
                ? cm.javascript({ jsx: true })
                : [];
        case CodeMirrorLanguageId.TSX:
            return typeof cm.javascript === 'function'
                ? cm.javascript({ jsx: true, typescript: true })
                : [];
        case CodeMirrorLanguageId.PERL:
            return cm.StreamLanguage && cm.perl
                ? cm.StreamLanguage.define(cm.perl)
                : [];
        case CodeMirrorLanguageId.YAML:
            return cm.StreamLanguage && cm.yaml
                ? cm.StreamLanguage.define(cm.yaml)
                : [];
        default:
            return [];
    }
}

/**
 * True, wenn die Sprache einen Lezer-Syntaxbaum liefert und damit Folding
 * unterstuetzt. StreamParser-basierte Sprachen (Perl, YAML) und Plain Text
 * liefern keine Fold-Information - ein aktivierter foldGutter wuerde dort
 * einen leeren Gutter rendern.
 */
export function supportsFolding(languageId: CodeMirrorLanguageId | null): boolean {
    switch (languageId) {
        case CodeMirrorLanguageId.SQL:
        case CodeMirrorLanguageId.JSON:
        case CodeMirrorLanguageId.JAVASCRIPT:
        case CodeMirrorLanguageId.TYPESCRIPT:
        case CodeMirrorLanguageId.JSX:
        case CodeMirrorLanguageId.TSX:
            return true;
        default:
            return false;
    }
}