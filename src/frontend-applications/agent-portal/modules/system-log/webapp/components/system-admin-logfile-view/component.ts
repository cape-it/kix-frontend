/* eslint-disable @typescript-eslint/naming-convention */
/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { TreeNode } from '../../../../base-components/webapp/core/tree';
import { TranslationService } from '../../../../../modules/translation/webapp/core/TranslationService';
import { LogFile } from '../../../model/LogFile';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { LogFileProperty } from '../../../model/LogFileProperty';
import { LogTier } from '../../../model/LogTier';
import { CodeMirrorEditor } from '../../../../base-components/webapp/core/CodeMirrorEditor';

const LOG_PREFIX = '[system-admin-logfile-view]';

/**
 * Entprellung der Filter-Eingabe: der Alt-Code filterte pro Tastendruck und
 * ersetzte dabei das gesamte Dokument inkl. RegExp-Kompilierung.
 */
const FILTER_DEBOUNCE_MS = 250;

/** Unterer/oberer Rahmen fuer das Auto-Refresh, um API-Last zu begrenzen. */
const MIN_REFRESH_INTERVAL_SEC = 1;
const MAX_REFRESH_INTERVAL_SEC = 3600;

const DEFAULT_TAIL_COUNT = 100;

class Component extends AbstractMarkoComponent<ComponentState> {

    private logFile: LogFile = null;
    private logLevel: string[] = [];
    private intervalId: number = null;

    /** Zentrale CodeMirror-6-Fassade. Ersetzt `declare let CodeMirror: any`. */
    private editor: CodeMirrorEditor = null;

    private filterDebounce: ReturnType<typeof setTimeout> = null;

    /**
     * Gesamtzahl verfuegbarer Log-Level des aktuellen Tiers. Benoetigt, um
     * "alle ausgewaehlt" korrekt zu erkennen.
     */
    private availableLogLevelCount: number = 0;

    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.logLevel = [];
        this.state.loadLogLevelNodes = this.loadLogLevelNodes.bind(this);
        this.state.loadWrapLinesNodes = this.loadWrapLinesNodes.bind(this);

        this.state.translations = await TranslationService.createTranslationObject([
            'Translatable#View Log File',
            'Translatable#Tail Lines',
            'Translatable#Refresh Interval(sec)',
            'Translatable#Log Level',
            'Translatable#Wrap Lines',
            'Translatable#yes',
            'Translatable#no',
            'Translatable#Filter Log Level'
        ]);

        this.initCodeEditor();

        // Der Alt-Code rief loadLogFile() NUR innerhalb von initCodeEditor()
        // auf, wenn getEl() ein Element lieferte. War das DOM noch nicht
        // bereit, wurde der Log-Inhalt nie geladen und der Viewer blieb
        // dauerhaft leer. Die Fassade puffert setValue() bis zur Erzeugung.
        await this.loadLogFile();
        this.setRefreshInterval();

        // Titel benoetigt das geladene logFile, daher bewusst nachgelagert.
        this.state.title =
            `${this.state.translations['Translatable#View Log File']}: ${this.logFile?.DisplayName || ''}`;

        this.state.prepared = true;
    }

    /**
     * Baut Timer, Entprellung, Editor UND den EventService-Subscriber der
     * Basisklasse ab.
     *
     * Der Alt-Code rief super.onDestroy() nicht auf - dadurch leakte der
     * Subscriber bei jedem Schliessen des Log-Views. Ebenso wurde der
     * CM5-Editor nie zerstoert.
     */
    public onDestroy(): void {
        if (this.intervalId) {
            window.clearInterval(this.intervalId);
            this.intervalId = null;
        }

        if (this.filterDebounce) {
            clearTimeout(this.filterDebounce);
            this.filterDebounce = null;
        }

        this.editor?.destroy();
        this.editor = null;

        super.onDestroy();
    }

    /**
     * Erzeugt die Editor-Fassade.
     *
     * Bewusst keine Language-Extension: der Log-Inhalt ist Plain Text.
     * Bewusst kein foldGutter: Plain Text liefert keine Fold-Information, die
     * Option war bereits in CM5 wirkungslos (foldcode.js wurde in der
     * application/index.marko nie geladen).
     *
     * Die Hoehe kommt ausschliesslich aus style.less (.content); die Fassade
     * fuellt den Host mit 100%. Das ersetzt setSize('100%', '65vh') und
     * beseitigt den Konflikt mit dem zusaetzlich gesetzten height: 700px.
     */
    private initCodeEditor(): void {
        this.editor = new CodeMirrorEditor({
            readOnly: true,
            lineNumbers: true,
            lineWrapping: true,
            height: '100%',
            doc: ''
        });

        this.editor.mount({
            resolveHost: () => (this as any).getEl(this.state.editorId) as HTMLElement,
            onMountFailed: () => {
                // Degradation statt Crash: das Template rendert ein <pre>.
                console.error(`${LOG_PREFIX} Editor nicht verfuegbar, falle auf <pre> zurueck.`);
                this.editor?.destroy();
                this.editor = null;
                this.state.editorAvailable = false;
            }
        });
    }

    public async loadLogLevelNodes(): Promise<TreeNode[]> {
        let nodes: TreeNode[] = [];
        const tier = this.context?.getAdditionalInformation('TIER');

        if (tier === LogTier.FRONTEND) {
            nodes = [
                new TreeNode('info', 'Info'),
                new TreeNode('warning', 'Warning'),
                new TreeNode('error', 'Error'),
                new TreeNode('debug', 'Debug')
            ];
        } else {
            nodes = [
                new TreeNode('Info', 'Info'),
                new TreeNode('Notice', 'Notice'),
                new TreeNode('Error', 'Error'),
                new TreeNode('Debug', 'Debug')
            ];
        }

        nodes.forEach((n) => { n.selected = true; });
        this.availableLogLevelCount = nodes.length;

        return nodes;
    }

    public async loadWrapLinesNodes(): Promise<TreeNode[]> {
        const nodes: TreeNode[] = [
            new TreeNode(true, this.getString('yes')),
            new TreeNode(false, this.getString('no'))
        ];
        nodes[0].selected = true;
        return nodes;
    }

    /**
     * Fix: "alle ausgewaehlt" wird gegen die GESAMTmenge geprueft und fuer
     * beide Tiers identisch behandelt.
     *
     * Alt-Code:
     *   this.logLevel = tier === LogTier.FRONTEND && nodes.length === this.logLevel.length
     *       ? [] : nodes.map((n) => n.id);
     * Eine gleich grosse, aber inhaltlich andere Auswahl setzte den Filter
     * fuer FRONTEND still auf [] (= alles laden); fuer BACKEND griff die
     * Logik nie.
     */
    public logLevelFilterChanged(nodes: TreeNode[]): void {
        const selected = (nodes ?? []).map((n) => String(n.id));

        this.logLevel = this.availableLogLevelCount > 0 && selected.length >= this.availableLogLevelCount
            ? []
            : selected;

        this.context?.setAdditionalInformation('LOG_LEVEL', this.logLevel);

        this.loadLogFile().catch((error) => {
            console.error(`${LOG_PREFIX} Laden nach Level-Filter fehlgeschlagen:`, error);
        });
    }

    /**
     * Fix: persistiert die Tail-Anzahl. Der Alt-Code schrieb hier
     * this.logLevel unter den Schluessel 'TAIL_COUNT' und legte zudem einen
     * string in ein number-Feld.
     */
    public tailCountChanged(event: any): void {
        const parsed = Number(event?.target?.value);

        this.state.tailCount = Number.isFinite(parsed) && parsed > 0
            ? Math.trunc(parsed)
            : DEFAULT_TAIL_COUNT;

        this.context?.setAdditionalInformation('TAIL_COUNT', this.state.tailCount);

        this.loadLogFile().catch((error) => {
            console.error(`${LOG_PREFIX} Laden nach Tail-Aenderung fehlgeschlagen:`, error);
        });
    }

    public refreshIntervalChanged(event: any): void {
        const parsed = Number(event?.target?.value);

        this.state.refreshInterval = Number.isFinite(parsed) && parsed >= MIN_REFRESH_INTERVAL_SEC
            ? Math.min(Math.trunc(parsed), MAX_REFRESH_INTERVAL_SEC)
            : 0;

        this.setRefreshInterval();
    }

    /**
     * Fix: lineWrapping ist in CM6 eine Extension, kein mutierbares
     * Option-Feld. CM5 `setOption('lineWrapping', ...)` wird ueber die
     * Fassade als Compartment-Rekonfiguration ausgefuehrt.
     */
    public wrapLinesChanged(nodes: TreeNode[]): void {
        if (!nodes?.length) {
            return;
        }

        this.editor?.setLineWrapping(Boolean(nodes[0].id));
    }

    /** Fix: entprellt statt pro Tastendruck das Dokument zu ersetzen. */
    public filterChanged(event: any): void {
        this.state.filter = event?.target?.value ?? '';

        if (this.filterDebounce) {
            clearTimeout(this.filterDebounce);
        }

        this.filterDebounce = setTimeout(() => {
            this.filterDebounce = null;
            this.filterContent();
        }, FILTER_DEBOUNCE_MS);
    }

    public keydown(event: any): void {
        if (event?.keyCode === 13 || event?.key === 'Enter') {
            // Enter filtert sofort, ohne die Entprellung abzuwarten.
            if (this.filterDebounce) {
                clearTimeout(this.filterDebounce);
                this.filterDebounce = null;
            }
            this.filterChanged(event);
        }
    }

    /**
     * Filtert den Log-Inhalt und schreibt ihn in den Editor.
     *
     * Deduplizierung, Pufferung vor dem Mount und Sticky-Tail-Scrolling sind
     * in CodeMirrorEditor.setValue() gekapselt. Der Alt-Code scrollte bei
     * jedem Aufruf - also alle refreshInterval Sekunden - ans Ende und riss
     * den Nutzer damit aus der Leseposition.
     */
    public filterContent(): void {
        const content = this.getContent();
        const lines = content ? content.split('\n') : [];
        const matcher = this.buildFilterMatcher();
        const filtered = matcher ? lines.filter((line) => matcher(line)) : lines;
        const text = filtered.join('\n');

        // setValue() puffert auch vor dem Mount, der Aufruf ist immer sicher.
        if (this.editor) {
            this.editor.setValue(text);
            return;
        }

        // Fallback, wenn das CodeMirror-Bundle nicht verfuegbar ist.
        this.state.fallbackContent = text;
    }

    /**
     * Fix: Der Alt-Code uebergab die Nutzereingabe ungefangen an
     * `new RegExp(...)`. Eingabe von "[", "(" oder "\" warf eine SyntaxError
     * und beendete das Filtern dauerhaft - der Filter-Input wirkte danach tot.
     *
     * RegExp-Faehigkeit bleibt erhalten, mit Fallback auf literalen Vergleich.
     */
    private buildFilterMatcher(): ((line: string) => boolean) | null {
        const raw = this.state.filter;
        if (!raw) {
            return null;
        }

        const needle = raw.toLowerCase();

        try {
            const regex = new RegExp(needle);
            return (line: string): boolean => regex.test(line.toLowerCase());
        } catch (error) {
            console.warn(
                `${LOG_PREFIX} Filter ist keine gueltige RegExp, ` +
                `wird als literaler Text behandelt: ${needle}`
            );
            return (line: string): boolean => line.toLowerCase().includes(needle);
        }
    }

    private getContent(): string {
        const encoded = this.logFile?.Content;
        if (!encoded) {
            return '';
        }

        try {
            return Buffer.from(encoded, 'base64').toString('utf8');
        } catch (error) {
            // `Buffer.from(undefined, ...)` wirft - ohne Guard bricht der
            // gesamte Refresh-Zyklus ab.
            console.error(`${LOG_PREFIX} Log-Inhalt nicht dekodierbar:`, error);
            return '';
        }
    }

    public async loadLogFile(): Promise<void> {
        const logFileId = this.context?.getObjectId();
        if (!logFileId) {
            return;
        }

        const tier = this.context.getAdditionalInformation('TIER') || LogTier.BACKEND;

        const files = await KIXObjectService.loadObjects<LogFile>(
            KIXObjectType.LOG_FILE, [logFileId],
            new KIXObjectLoadingOptions(null, null, null, [LogFileProperty.CONTENT], null, [
                ['Tail', String(this.state.tailCount)],
                ['Categories', this.logLevel.join(',')],
                ['tier', tier]
            ]), null, false, false
        );

        if (files?.length) {
            this.logFile = files[0];
            this.filterContent();
        }
    }

    public getString(pattern: string): string {
        const translation = this.state.translations?.['Translatable#' + pattern];
        return translation ? translation : pattern;
    }

    protected setRefreshInterval(): void {
        if (this.intervalId) {
            window.clearInterval(this.intervalId);
            this.intervalId = null;
        }

        if (this.state.refreshInterval >= MIN_REFRESH_INTERVAL_SEC) {
            this.intervalId = window.setInterval(() => {
                // Einzelfehler duerfen den Timer nicht unbehandelt lassen.
                this.loadLogFile().catch((error) => {
                    console.error(`${LOG_PREFIX} Auto-Refresh fehlgeschlagen:`, error);
                });
            }, this.state.refreshInterval * 1000);
        }
    }

    public onInput(input: any): void {
        super.onInput(input);
    }
}

module.exports = Component;