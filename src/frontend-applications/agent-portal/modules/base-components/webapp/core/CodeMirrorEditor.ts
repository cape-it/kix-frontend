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

import {
    getCodeMirror,
    ICodeMirrorBundle,
    CodeMirrorCompartment,
    CodeMirrorEditorView,
    CodeMirrorExtension,
    CodeMirrorKeyBinding
} from './CodeMirrorBundle';
import {
    buildLanguageExtension,
    resolveLanguageId,
    supportsFolding,
    CodeMirrorLanguageId,
    SqlSchemaConfig
} from './CodeMirrorLanguage';

/** Zeilenhoehe in px - Basis fuer die Hoehenberechnung aus `rows`. */
export const DEFAULT_LINE_HEIGHT_PX = 20;

/** Toleranz, ab der "am Ende" nicht mehr erkannt wird (Sticky Tail). */
const SCROLL_BOTTOM_TOLERANCE_PX = 24;

/**
 * 10 Versuche x 50 ms = 500 ms. Entspricht dem Fenster des alten
 * setTimeout(500), deckt aber den Marko-Re-Render adaptiv ab statt fix.
 */
const DEFAULT_MAX_MOUNT_ATTEMPTS = 10;
const DEFAULT_MOUNT_RETRY_DELAY_MS = 50;

/**
 * Fokus-Ring angelehnt an Bootstrap 5.3 `.form-control:focus`.
 * Bootstrap 5.3.2 ist global eingebunden, daher konsistente Optik.
 * WCAG 2.4.7 (Fokus sichtbar, Level AA) - darf NICHT auf outline:none
 * reduziert werden.
 */
const FOCUS_RING_BOX_SHADOW = '0 0 0 0.25rem rgba(13, 110, 253, 0.25)';
const FOCUS_RING_BORDER_COLOR = '#86b7fe';

const LOG_PREFIX = '[CodeMirrorEditor]';

export interface ICodeMirrorEditorOptions {
    /** CM5-Mode-String oder MIME-Variante, z. B. 'sql', 'application/json'. */
    language?: string | null;
    sqlSchema?: SqlSchemaConfig | null;
    readOnly?: boolean;
    lineWrapping?: boolean;
    /** Default: true */
    lineNumbers?: boolean;
    /** Nur wirksam, wenn die Sprache Folding unterstuetzt. */
    foldGutter?: boolean;
    /** Nur wirksam, wenn nicht readOnly. */
    autocompletion?: boolean;
    /** Nur wirksam, wenn nicht readOnly. */
    highlightActiveLine?: boolean;
    placeholder?: string;
    /** CSS-Wert, Default '100%'. */
    height?: string;
    fontSize?: string;
    lineHeight?: string;
    doc?: string;

    /**
     * BITV/WCAG 2.1.1 (Tastatur, Level A).
     *
     * Default true: der Editor ist per TAB erreichbar. `editable.of(false)`
     * macht .cm-content zu einem normalen <div>, das der Browser nicht
     * fokussieren kann - ohne tabindex waere der Editor fuer Tastaturnutzer
     * vollstaendig unerreichbar (kein Scrollen, kein Kopieren).
     *
     * Nur auf false setzen, wenn der Editor bewusst aus der Tab-Reihenfolge
     * excluded werden soll (z. B. reine Deko-Ansicht).
     */
    focusable?: boolean;

    /**
     * BITV/WCAG 4.1.2 (Name, Rolle, Wert, Level A).
     * Zugänglicher Name, wenn kein sichtbares Label-Element existiert.
     * Wird ignoriert, wenn ariaLabelledBy gesetzt ist.
     */
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    /** BITV/WCAG 4.1.2: Validierungszustand fuer assistive Technologien. */
    ariaInvalid?: boolean;

    onBlur?: (value: string) => void;
    onFocus?: () => void;
    onChange?: (value: string) => void;
}

export interface ICodeMirrorMountConfig {
    /**
     * Liefert das Host-Element. Darf null/undefined zurueckgeben, solange das
     * DOM noch nicht bereit ist - die Fassade wiederholt den Versuch.
     */
    resolveHost: () => HTMLElement | null | undefined;
    /** Max. Wiederholungen, Default 10. */
    maxAttempts?: number;
    /** Abstand zwischen Wiederholungen in ms, Default 50. */
    retryDelayMs?: number;
    /**
     * Wird gerufen, wenn Bundle oder Host endgueltig nicht verfuegbar sind.
     * Konsumenten MUESSEN hier degradieren (native Textarea, <pre>).
     */
    onMountFailed?: () => void;
}

export interface ISetValueOptions {
    /** true => immer ans Ende; false => nie; undefined => Sticky Tail. */
    scrollToEnd?: boolean;
    /** true => auch bei identischem Inhalt dispatchen. */
    force?: boolean;
}

/**
 * Zentrale CodeMirror-6-Fassade fuer alle KIX-Webapp-Komponenten.
 *
 * Kapselt View-Lifecycle, Compartment-Rekonfiguration, Deduplizierung von
 * Inhalts-Updates, ARIA-Zuordnung, Tastaturerreichbarkeit und
 * Sticky-Tail-Scrolling. Diese Klasse ist der einzige Ort ausserhalb von
 * CodeMirrorBundle, der CM6 direkt beruehrt.
 *
 * Instanzbasiert: es werden keine globalen Register mutiert (der CM5-Alt-Code
 * ueberschrieb CodeMirror.commands.autocomplete bei jeder Instanz), mehrere
 * Editoren auf einer Seite sind damit erstmals sicher.
 *
 * TASTATUR / BITV:
 * Tab wird von CM6 absichtlich NICHT gebunden, um das WCAG-Kriterium
 * "keine Tastaturfalle" zu erfuellen. `indentWithTab` darf daher nicht
 * unbedacht hinzugefuegt werden - falls doch, MUSS einer der Escape-Hatches
 * (Escape gefolgt von Tab, oder toggleTabFocusMode via Ctrl-m) in der
 * Nutzerdoku erwaehnt werden.
 */
export class CodeMirrorEditor {

    private view: CodeMirrorEditorView = null;
    private readonly options: ICodeMirrorEditorOptions;
    private resolvedLanguage: CodeMirrorLanguageId = null;

    private languageCompartment: CodeMirrorCompartment = null;
    private readOnlyCompartment: CodeMirrorCompartment = null;
    private wrapCompartment: CodeMirrorCompartment = null;
    private placeholderCompartment: CodeMirrorCompartment = null;
    private themeCompartment: CodeMirrorCompartment = null;
    private contentAttributesCompartment: CodeMirrorCompartment = null;

    private mountConfig: ICodeMirrorMountConfig = null;
    private mountTimeout: ReturnType<typeof setTimeout> = null;
    private mountAttempts = 0;
    private destroyed = false;

    /** Letzter geschriebener Inhalt, fuer Dedup gegen redundante Updates. */
    private renderedDoc: string = null;

    public constructor(options: ICodeMirrorEditorOptions = {}) {
        this.options = { ...options };
        this.resolvedLanguage = resolveLanguageId(this.options.language);
        this.renderedDoc = this.options.doc ?? '';
    }

    // ------------------------------------------------------------------
    // Lifecycle
    // ------------------------------------------------------------------

    /**
     * Erzeugt die Editor-View im Host-Element.
     *
     * @returns true, wenn die View synchron erzeugt wurde. Bei asynchronem
     *          Fehlschlag wird `onMountFailed` gerufen.
     */
    public mount(config: ICodeMirrorMountConfig): boolean {
        if (this.destroyed) {
            console.error(`${LOG_PREFIX} mount() wurde nach destroy() aufgerufen.`);
            return false;
        }
        if (this.view) {
            return true;
        }
        if (!config?.resolveHost) {
            console.error(`${LOG_PREFIX} mount() erfordert resolveHost().`);
            return false;
        }

        this.mountConfig = config;
        this.mountAttempts = 0;

        return this.tryMount();
    }

    private tryMount(): boolean {
        if (this.destroyed || this.view) {
            return Boolean(this.view);
        }

        const cm = getCodeMirror();
        const host = cm ? this.mountConfig.resolveHost() : null;

        if (cm && host) {
            this.createView(cm, host);
            return true;
        }

        const maxAttempts = this.mountConfig.maxAttempts ?? DEFAULT_MAX_MOUNT_ATTEMPTS;
        const delay = this.mountConfig.retryDelayMs ?? DEFAULT_MOUNT_RETRY_DELAY_MS;

        if (this.mountAttempts >= maxAttempts) {
            console.error(
                cm
                    ? `${LOG_PREFIX} Host-Element nicht gefunden, Editor wurde nicht erzeugt.`
                    : `${LOG_PREFIX} CodeMirror-Bundle nicht geladen ` +
                    '(static/codemirror6/codemirror6.min.js). Pruefen Sie den <script>-Tag ' +
                    'der application/index.marko und `npm run build-codemirror`.'
            );
            this.mountConfig.onMountFailed?.();
            return false;
        }

        this.mountAttempts++;
        this.mountTimeout = setTimeout(() => {
            this.mountTimeout = null;
            this.tryMount();
        }, delay);

        return false;
    }

    private createView(cm: ICodeMirrorBundle, host: HTMLElement): void {
        this.languageCompartment = new cm.Compartment();
        this.readOnlyCompartment = new cm.Compartment();
        this.wrapCompartment = new cm.Compartment();
        this.placeholderCompartment = new cm.Compartment();
        this.themeCompartment = new cm.Compartment();
        this.contentAttributesCompartment = new cm.Compartment();

        // CM6 uebernimmt das Host-Element; vorhandenen Inhalt entfernen.
        host.textContent = '';

        this.view = new cm.EditorView({
            parent: host,
            state: cm.EditorState.create({
                doc: this.options.doc ?? '',
                extensions: this.buildExtensions()
            })
        });
    }

    /**
     * Zerstoert View, Compartments und ausstehende Mount-Retries.
     * Muss von jeder Komponente in onDestroy() gerufen werden.
     */
    public destroy(): void {
        this.destroyed = true;

        if (this.mountTimeout) {
            clearTimeout(this.mountTimeout);
            this.mountTimeout = null;
        }

        if (this.view) {
            try {
                this.view.destroy();
            } catch (error) {
                console.error(`${LOG_PREFIX} Fehler beim Zerstoeren der Editor-View:`, error);
            }
            this.view = null;
        }

        this.languageCompartment = null;
        this.readOnlyCompartment = null;
        this.wrapCompartment = null;
        this.placeholderCompartment = null;
        this.themeCompartment = null;
        this.contentAttributesCompartment = null;
        this.renderedDoc = null;
        this.mountConfig = null;
    }

    public isMounted(): boolean {
        return this.view !== null;
    }

    // ------------------------------------------------------------------
    // Extensions
    // ------------------------------------------------------------------

    // eslint-disable-next-line max-lines-per-function
    private buildExtensions(): CodeMirrorExtension[] {
        const cm = getCodeMirror();
        if (!cm) {
            return [];
        }

        const extensions: CodeMirrorExtension[] = [];
        const editable = !this.options.readOnly;
        const foldable = Boolean(this.options.foldGutter) && supportsFolding(this.resolvedLanguage);

        extensions.push(cm.highlightSpecialChars());

        if (this.options.lineNumbers !== false) {
            extensions.push(cm.lineNumbers());
        }

        // Folding nur bei Lezer-Grammatik. Plain Text und StreamParser
        // (Perl/YAML) liefern keine Fold-Information.
        if (foldable && typeof cm.foldGutter === 'function') {
            extensions.push(cm.foldGutter());
        }

        if (editable) {
            if (typeof cm.drawSelection === 'function') {
                extensions.push(cm.drawSelection());
            }
            // Guard: fehlt der Export im Bundle, bleibt der Editor bedienbar -
            // nur ohne Undo. validateBundle() meldet die Ursache in der Console.
            if (typeof cm.history === 'function') {
                extensions.push(cm.history());
            }
            if (typeof cm.closeBrackets === 'function') {
                extensions.push(cm.closeBrackets());
            }
            if (this.options.highlightActiveLine && typeof cm.highlightActiveLine === 'function') {
                extensions.push(cm.highlightActiveLine());
            }
        }

        if (typeof cm.defaultHighlightStyle !== 'undefined') {
            extensions.push(
                cm.syntaxHighlighting(cm.defaultHighlightStyle, { fallback: true })
            );
        }

        // BITV/WCAG 2.1.2: defaultKeymap bindet Tab bewusst NICHT
        // (kein indentWithTab), damit der Editor keine Tastaturfalle ist.
        const keymaps: CodeMirrorKeyBinding[] = [];

        if (foldable && Array.isArray(cm.foldKeymap)) {
            keymaps.push(...cm.foldKeymap);
        }
        if (editable) {
            if (Array.isArray(cm.defaultKeymap)) {
                keymaps.push(...cm.defaultKeymap);
            }
            if (Array.isArray(cm.historyKeymap)) {
                keymaps.push(...cm.historyKeymap);
            }
        }
        if (editable && this.options.autocompletion && typeof cm.autocompletion === 'function') {
            extensions.push(cm.autocompletion());
            if (Array.isArray(cm.completionKeymap)) {
                keymaps.push(...cm.completionKeymap);
            }
        }
        if (keymaps.length) {
            extensions.push(cm.keymap.of(keymaps));
        }

        extensions.push(
            this.languageCompartment.of(this.buildLanguage()),
            this.readOnlyCompartment.of(this.buildReadOnly()),
            this.wrapCompartment.of(
                this.options.lineWrapping ? cm.EditorView.lineWrapping : []
            ),
            this.placeholderCompartment.of(this.buildPlaceholder()),
            this.themeCompartment.of(this.buildTheme()),
            // BITV/WCAG 2.1.1 + 4.1.2: tabindex und ARIA ueber die von CM6
            // vorgesehene Facet statt per manuellem setAttribute.
            this.contentAttributesCompartment.of(
                cm.EditorView.contentAttributes.of(this.buildContentAttributes())
            )
        );

        if (this.options.onBlur || this.options.onFocus) {
            extensions.push(cm.EditorView.domEventHandlers({
                blur: (): void => this.options.onBlur?.(this.getValue()),
                focus: (): void => this.options.onFocus?.()
            }));
        }

        if (this.options.onChange) {
            extensions.push(cm.EditorView.updateListener.of((update): void => {
                if (update.docChanged) {
                    this.renderedDoc = update.state.doc.toString();
                    this.options.onChange(this.renderedDoc);
                }
            }));
        }

        return extensions;
    }

    /**
     * Attribute fuer .cm-content (view.contentDOM).
     *
     * BITV/WCAG 2.1.1 (Tastatur, Level A):
     * `EditorView.editable.of(false)` macht .cm-content zu einem regulaeren
     * <div>, das der Browser nicht fokussieren kann. DOM-Elemente ohne Fokus
     * erhalten keine Tastaturevents - ohne tabindex koennte ein Tastaturnutzer
     * den read-only Log-Viewer weder per TAB erreichen noch mit Pfeiltasten
     * scrollen oder mit Strg+C kopieren.
     *
     * BITV/WCAG 4.1.2 (Name, Rolle, Wert, Level A):
     * Rolle und Wert liefert CM6 (contentDOM als Textbox mit Dokumentinhalt);
     * der Name muss explizit gesetzt werden - per aria-labelledby, wenn ein
     * sichtbares Label existiert, sonst per aria-label.
     */
    private buildContentAttributes(): Record<string, string> {
        const attributes: Record<string, string> = {};

        attributes.tabindex = this.options.focusable === false ? '-1' : '0';

        // aria-labelledby hat Vorrang: ein sichtbares Label ist gegenueber
        // aria-label bevorzugt (BITV 1.3.1 / 3.3.2).
        if (this.options.ariaLabelledBy) {
            attributes['aria-labelledby'] = this.options.ariaLabelledBy;
        } else if (this.options.ariaLabel) {
            attributes['aria-label'] = this.options.ariaLabel;
        }

        if (this.options.ariaDescribedBy) {
            attributes['aria-describedby'] = this.options.ariaDescribedBy;
        }

        if (this.options.readOnly) {
            attributes['aria-readonly'] = 'true';
        }

        if (this.options.ariaInvalid) {
            attributes['aria-invalid'] = 'true';
        }

        return attributes;
    }

    private buildLanguage(): CodeMirrorExtension {
        const cm = getCodeMirror();
        return cm ? buildLanguageExtension(cm, this.resolvedLanguage, this.options.sqlSchema) : [];
    }

    private buildReadOnly(): CodeMirrorExtension[] {
        const cm = getCodeMirror();
        if (!cm) {
            return [];
        }
        const readOnly = Boolean(this.options.readOnly);
        return [
            cm.EditorState.readOnly.of(readOnly),
            cm.EditorView.editable.of(!readOnly)
        ];
    }

    private buildPlaceholder(): CodeMirrorExtension {
        const cm = getCodeMirror();
        return cm && this.options.placeholder && typeof cm.editorPlaceholder === 'function'
            ? cm.editorPlaceholder(this.options.placeholder)
            : [];
    }

    /**
     * Farbwerte entsprechen dem bisherigen static/codemirror/codemirror.css,
     * damit die Migration optisch neutral bleibt. CM6 bringt kein CSS mit -
     * Styling laeuft ausschliesslich ueber EditorView.theme.
     */
    // eslint-disable-next-line max-lines-per-function
    private buildTheme(): CodeMirrorExtension {
        const cm = getCodeMirror();
        if (!cm) {
            return [];
        }

        const lineHeight = this.options.lineHeight ?? `${DEFAULT_LINE_HEIGHT_PX}px`;

        return cm.EditorView.theme({
            '&': {
                height: this.options.height ?? '100%',
                fontSize: this.options.fontSize ?? '0.8125rem'
            },
            // BITV/WCAG 2.4.7 (Fokus sichtbar, Level AA).
            // Der Alt-Code setzte hier outline:none und entfernte damit den
            // einzigen Fokus-Indikator. Stattdessen ein sichtbarer Ring
            // analog Bootstrap 5.3 .form-control:focus.
            '&.cm-focused': {
                outline: '0',
                borderColor: FOCUS_RING_BORDER_COLOR,
                boxShadow: FOCUS_RING_BOX_SHADOW
            },
            '.cm-scroller': { overflow: 'auto', fontFamily: 'monospace' },
            '.cm-content': { lineHeight, caretColor: '#000' },
            // Sichtbarer Rahmen als Anker fuer den Fokus-Ring.
            '.cm-editor': { border: '1px solid #ced4da', borderRadius: '0.25rem' },
            '.cm-gutters': {
                backgroundColor: '#f7f7f7',
                borderRight: '1px solid #ddd',
                color: 'black'
            },
            '.cm-lineNumbers .cm-gutterElement': {
                padding: '0 3px 0 5px',
                minWidth: '20px',
                textAlign: 'right'
            },
            // Ersatz fuer das entfernte static/codemirror/hint/show-hint.css.
            '.cm-tooltip': {
                backgroundColor: '#fff',
                border: '1px solid silver',
                borderRadius: '3px',
                boxShadow: '2px 3px 5px rgba(0, 0, 0, .2)',
                fontFamily: 'monospace',
                fontSize: '90%'
            },
            '.cm-tooltip-autocomplete ul li[aria-selected]': {
                backgroundColor: '#08f',
                color: '#fff'
            }
        });
    }

    // ------------------------------------------------------------------
    // Inhalt
    // ------------------------------------------------------------------

    public getValue(): string {
        return this.view ? this.view.state.doc.toString() : (this.options.doc ?? '');
    }

    /**
     * Schreibt den Dokumentinhalt.
     *
     * - Dedup: identischer Inhalt wird nicht erneut dispatched. Erhaelt
     *   Selektion und Scroll-Position, spart Render-Arbeit beim Auto-Refresh.
     * - Sticky Tail: die Scroll-Entscheidung faellt VOR dem dispatch, weil der
     *   Replace die Position zuruecksetzt.
     * - Vor dem Mount wird der Wert gepuffert und geht nicht verloren.
     */
    public setValue(value: string | null, opts: ISetValueOptions = {}): void {
        const next = value ?? '';

        if (!this.view) {
            this.options.doc = next;
            this.renderedDoc = next;
            return;
        }

        if (!opts.force && next === this.renderedDoc) {
            return;
        }

        const stickToBottom = typeof opts.scrollToEnd === 'boolean'
            ? opts.scrollToEnd
            : this.isScrolledToBottom();

        this.view.dispatch({
            changes: { from: 0, to: this.view.state.doc.length, insert: next }
        });
        this.renderedDoc = next;

        if (stickToBottom) {
            this.scrollToBottom();
        }
    }

    public isScrolledToBottom(): boolean {
        const scroller = this.view?.scrollDOM;
        if (!scroller) {
            return true;
        }
        return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
            <= SCROLL_BOTTOM_TOLERANCE_PX;
    }

    public scrollToBottom(): void {
        const cm = getCodeMirror();
        if (!this.view || !cm) {
            return;
        }
        // Separater Dispatch: die Position bezieht sich auf den bereits
        // aktualisierten State, sonst wird sie durch die Changes gemappt.
        this.view.dispatch({
            effects: cm.EditorView.scrollIntoView(this.view.state.doc.length, { y: 'end' })
        });
    }

    // ------------------------------------------------------------------
    // Fokus (BITV/WCAG 2.1.1, 2.4.3)
    // ------------------------------------------------------------------

    /** Setzt den Fokus auf den Editor, falls er per TAB erreichbar ist. */
    public focus(): void {
        if (!this.view) {
            return;
        }
        if (this.options.focusable === false) {
            console.warn(
                `${LOG_PREFIX} focus() ignoriert: Editor ist mit focusable=false ` +
                'konfiguriert und damit nicht per Tastatur erreichbar.'
            );
            return;
        }
        this.view.focus();
    }

    public hasFocus(): boolean {
        return Boolean(this.view?.hasFocus);
    }

    // ------------------------------------------------------------------
    // Rekonfiguration zur Laufzeit (Compartment-basiert)
    // ------------------------------------------------------------------

    public setLanguage(language: string | null): void {
        this.options.language = language;
        this.resolvedLanguage = resolveLanguageId(language);
        this.reconfigure(this.languageCompartment, this.buildLanguage());
    }

    public setSqlSchema(schema: SqlSchemaConfig | null): void {
        this.options.sqlSchema = schema;
        this.reconfigure(this.languageCompartment, this.buildLanguage());
    }

    /**
     * Aendert readOnly. Aktualisiert zwingend auch die contentAttributes,
     * weil aria-readonly Teil des zugänglichen Zustands ist (WCAG 4.1.2).
     */
    public setReadOnly(readOnly: boolean): void {
        this.options.readOnly = readOnly;
        this.reconfigure(this.readOnlyCompartment, this.buildReadOnly());
        this.applyContentAttributes();
    }

    /** Ersetzt CM5 `setOption('lineWrapping', bool)`. */
    public setLineWrapping(lineWrapping: boolean): void {
        const cm = getCodeMirror();
        if (!cm) {
            return;
        }
        this.options.lineWrapping = lineWrapping;
        this.reconfigure(
            this.wrapCompartment,
            lineWrapping ? cm.EditorView.lineWrapping : []
        );
    }

    public setPlaceholder(placeholder: string): void {
        this.options.placeholder = placeholder;
        this.reconfigure(this.placeholderCompartment, this.buildPlaceholder());
    }

    public setHeight(height: string): void {
        this.options.height = height;
        this.reconfigure(this.themeCompartment, this.buildTheme());
    }

    public setAriaLabelledBy(id: string): void {
        this.options.ariaLabelledBy = id;
        this.applyContentAttributes();
    }

    public setAriaLabel(label: string): void {
        this.options.ariaLabel = label;
        this.applyContentAttributes();
    }

    /** BITV/WCAG 4.1.2: Validierungszustand fuer assistive Technologien. */
    public setAriaInvalid(invalid: boolean): void {
        this.options.ariaInvalid = invalid;
        this.applyContentAttributes();
    }

    /**
     * BITV/WCAG 2.1.1: Fokussierbarkeit zur Laufzeit umschalten.
     */
    public setFocusable(focusable: boolean): void {
        this.options.focusable = focusable;
        this.applyContentAttributes();
    }

    /**
     * ARIA und tabindex laufen ueber die contentAttributes-Facet, nicht ueber
     * setAttribute auf contentDOM: CM6 verwaltet diese Attribute selbst und
     * kann manuelle Setzungen bei einer Neuberechnung ueberschreiben.
     */
    private applyContentAttributes(): void {
        const cm = getCodeMirror();
        if (!cm || !this.contentAttributesCompartment) {
            return;
        }
        this.reconfigure(
            this.contentAttributesCompartment,
            cm.EditorView.contentAttributes.of(this.buildContentAttributes())
        );
    }

    private reconfigure(
        compartment: CodeMirrorCompartment | null,
        extension: CodeMirrorExtension
    ): void {
        if (!this.view || !compartment) {
            return;
        }
        this.view.dispatch({ effects: compartment.reconfigure(extension) });
    }
}