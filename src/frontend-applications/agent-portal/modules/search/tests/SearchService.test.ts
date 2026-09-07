/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import * as chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import { SearchDefinition } from '../webapp/core/SearchDefinition';
import { SearchAPIClient } from '../../../api-client/search/Search';
import { SessionAPIClient } from '../../../api-client/session/Session';
import { ContextMode } from '../../../model/ContextMode';
import { FilterCriteria } from '../../../model/FilterCriteria';
import { FilterDataType } from '../../../model/FilterDataType';
import { FilterType } from '../../../model/FilterType';
import { KIXObjectProperty } from '../../../model/kix/KIXObjectProperty';
import { KIXObjectType } from '../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../model/KIXObjectLoadingOptions';
import { ApplicationEvent } from '../../base-components/webapp/core/ApplicationEvent';
import { BookmarkService } from '../../base-components/webapp/core/BookmarkService';
import { ContextService } from '../../base-components/webapp/core/ContextService';
import { EventService } from '../../base-components/webapp/core/EventService';
import { KIXObjectService } from '../../base-components/webapp/core/KIXObjectService';
import { LabelService } from '../../base-components/webapp/core/LabelService';
import { OverlayService } from '../../base-components/webapp/core/OverlayService';
import { PlaceholderService } from '../../base-components/webapp/core/PlaceholderService';
import { PortalNotificationService } from '../../portal-notification/server/PortalNotificationService';
import { TableFactoryService } from '../../table/webapp/core/factory/TableFactoryService';
import { SearchCache } from '../model/SearchCache';
import { SearchOperator } from '../model/SearchOperator';
import { SearchProperty } from '../model/SearchProperty';
import { SearchContext } from '../webapp/core/SearchContext';
import { SearchService } from '../webapp/core/SearchService';

chai.use(chaiAsPromised);
const expect = chai.expect;

// ============================================================================
// Test-Doubles
// ============================================================================

/** Konkrete SearchDefinition mit kontrollierbarem Verhalten */
class FakeSearchDefinition extends SearchDefinition {

    public prepareFormFilterCriteriaCalls: FilterCriteria[][] = [];
    public getLoadingOptionsCalls: any[] = [];
    /** Kriterium, das aus prepareFormFilterCriteria zurueckgegeben wird */
    public returnedCriteria: FilterCriteria[] = [];

    public async prepareFormFilterCriteria(criteria: FilterCriteria[]): Promise<FilterCriteria[]> {
        this.prepareFormFilterCriteriaCalls.push(criteria);
        return this.returnedCriteria.length ? this.returnedCriteria : criteria;
    }

    public async getLoadingOptions(
        criteria: FilterCriteria[], limit: number, sortAttribute?: string, sortDescending?: boolean
    ): Promise<KIXObjectLoadingOptions> {
        this.getLoadingOptionsCalls.push({ criteria, limit, sortAttribute, sortDescending });
        return new KIXObjectLoadingOptions(criteria, undefined, limit, [KIXObjectProperty.DYNAMIC_FIELDS]);
    }
}

function fakeKixObject(objectId: string | number, extra: Record<string, unknown> = {}): any {
    return {
        ObjectId: objectId,
        KIXObjectType: 'Ticket',
        getIdPropertyName: () => 'TicketID',
        ...extra
    };
}

function fakeSearchCache(overrides: Partial<SearchCache> = {}): SearchCache {
    const cache = new SearchCache(
        overrides.id ?? 'cache-1',
        overrides.contextId ?? 'search-ticket-context',
        overrides.objectType ?? 'Ticket',
        overrides.criteria ?? [],
        overrides.result ?? [],
        overrides.fulltextValue ?? null
    );
    if (overrides.name !== undefined) { cache.name = overrides.name; }
    if (overrides.limit !== undefined) { cache.limit = overrides.limit; }
    if (overrides.userId !== undefined) { cache.userId = overrides.userId; }
    if (overrides.userDisplayText !== undefined) {
        cache.userDisplayText = overrides.userDisplayText;
    }
    if (overrides.sortAttribute !== undefined) { cache.sortAttribute = overrides.sortAttribute; }
    if (overrides.sortDescending !== undefined) { cache.sortDescending = overrides.sortDescending; }
    return cache;
}

/**
 * Erzeugt ein Objekt, das instanceof SearchContext ist, ohne den
 * Context-Konstruktor (und dessen Seiteneffekte) auszufuehren.
 */
function fakeSearchContextInstance(): any {
    const context = Object.create(SearchContext.prototype);
    context.descriptor = {
        contextId: 'search-ticket-context',
        urlPaths: ['/search'],
        kixObjectTypes: ['Ticket']
    };
    context.instanceId = 'instance-1';
    context.contextId = 'search-ticket-context';
    context.setSearchCacheCalls = [];
    context.setSearchResultCalls = [];
    context.setSearchCache = (cache: SearchCache) => context.setSearchCacheCalls.push(cache);
    context.setSearchResult = (objects: any[]) => context.setSearchResultCalls.push(objects);
    context.getAdditionalInformation = () => undefined;
    context.prepareContextLoadingOptions = async (_t: any, lo: KIXObjectLoadingOptions) => lo;
    return context;
}

// ============================================================================
// Suite
// ============================================================================

describe('SearchService', () => {

    const originals = {
        searchApiClientLoadAll: SearchAPIClient.loadAllSearches,
        searchApiClientLoadSearches: SearchAPIClient.loadSearches,
        searchApiClientLoadDefault: SearchAPIClient.loadDefaultUserSearch,
        searchApiClientSaveDefault: SearchAPIClient.saveSearchAsDefault,
        sessionGetCurrentUser: SessionAPIClient.getCurrentUser,
        kixLoadObjects: KIXObjectService.loadObjects,
        kixGetSortOrder: KIXObjectService.getSortOrder,
        contextServiceGetInstance: ContextService.getInstance,
        eventServiceGetInstance: EventService.getInstance,
        placeholderGetInstance: PlaceholderService.getInstance,
        bookmarkGetInstance: BookmarkService.getInstance,
        labelServiceGetInstance: LabelService.getInstance,
        tableFactoryGetInstance: TableFactoryService.getInstance,
        overlayGetInstance: OverlayService.getInstance,
        portalNotificationGetInstance: PortalNotificationService.getInstance
    };

    let service: SearchService;
    let definition: FakeSearchDefinition;

    // Aufgezeichnete Aufrufe
    let loadedObjectsCalls: any[];
    let loadObjectsResult: any[];
    let publishedEvents: Array<{ event: string; data: any }>;
    let publishedBookmarks: any[];
    let publishedNotifications: any[];
    let openedOverlays: any[];
    let replacedPlaceholders: string[];
    let allSearches: SearchCache[];
    let defaultUserSearch: SearchCache | null;
    let currentUser: any;
    let activeContext: any;
    let contextDescriptors: any[];
    let setActiveContextCalls: any[];

    beforeEach(() => {
        // Frische Singleton-Instanz pro Test
        (SearchService as any).INSTANCE = undefined;
        service = SearchService.getInstance();

        definition = new FakeSearchDefinition('Ticket');
        service.registerSearchDefinition(definition);

        loadedObjectsCalls = [];
        loadObjectsResult = [fakeKixObject(1), fakeKixObject(2)];
        publishedEvents = [];
        publishedBookmarks = [];
        publishedNotifications = [];
        openedOverlays = [];
        replacedPlaceholders = [];
        allSearches = [];
        defaultUserSearch = null;
        currentUser = { UserID: 42, UserLogin: 'agent' };
        activeContext = undefined;
        contextDescriptors = [];
        setActiveContextCalls = [];

        SearchAPIClient.loadAllSearches = (async () => allSearches) as any;
        SearchAPIClient.loadSearches = (async () => allSearches) as any;
        SearchAPIClient.loadDefaultUserSearch = (async () => defaultUserSearch) as any;
        SearchAPIClient.saveSearchAsDefault = (async () => undefined) as any;
        SessionAPIClient.getCurrentUser = (async () => currentUser) as any;

        KIXObjectService.loadObjects = (async (...args: any[]) => {
            loadedObjectsCalls.push(args);
            return loadObjectsResult;
        }) as any;
        KIXObjectService.getSortOrder = (async (
            attribute: string, descending: boolean, type: string
        ) => `${type}.${attribute}:${descending ? 'down' : 'up'}`) as any;

        ContextService.getInstance = (() => ({
            getActiveContext: () => activeContext,
            getContextDescriptors: () => contextDescriptors,
            getContextDescriptor: (id: string) => contextDescriptors.find((d) => d.contextId === id),
            setActiveContext: async (...args: any[]) => {
                setActiveContextCalls.push(args);
                return activeContext;
            }
        })) as any;

        EventService.getInstance = (() => ({
            publish: (event: string, data: any) => publishedEvents.push({ event, data }),
            subscribe: () => null,
            unsubscribe: () => null
        })) as any;

        PlaceholderService.getInstance = (() => ({
            replacePlaceholders: async (value: string) => {
                replacedPlaceholders.push(value);
                return value;
            }
        })) as any;

        BookmarkService.getInstance = (() => ({
            publishBookmarks: (...args: any[]) => publishedBookmarks.push(args)
        })) as any;

        LabelService.getInstance = (() => ({
            getObjectIconForType: (objectType: string) => `icon-${objectType}`
        })) as any;

        TableFactoryService.getInstance = (() => ({
            getTableFactory: () => ({
                getDefaultColumnConfigurations: async () => [{ property: 'Title' }]
            })
        })) as any;

        OverlayService.getInstance = (() => ({
            openOverlay: (...args: any[]) => openedOverlays.push(args)
        })) as any;

        PortalNotificationService.getInstance = (() => ({
            publishNotifications: (notifications: any[]) => publishedNotifications.push(...notifications)
        })) as any;
    });

    after(() => {
        SearchAPIClient.loadAllSearches = originals.searchApiClientLoadAll;
        SearchAPIClient.loadSearches = originals.searchApiClientLoadSearches;
        SearchAPIClient.loadDefaultUserSearch = originals.searchApiClientLoadDefault;
        SearchAPIClient.saveSearchAsDefault = originals.searchApiClientSaveDefault;
        SessionAPIClient.getCurrentUser = originals.sessionGetCurrentUser;
        KIXObjectService.loadObjects = originals.kixLoadObjects;
        KIXObjectService.getSortOrder = originals.kixGetSortOrder;
        ContextService.getInstance = originals.contextServiceGetInstance;
        EventService.getInstance = originals.eventServiceGetInstance;
        PlaceholderService.getInstance = originals.placeholderGetInstance;
        BookmarkService.getInstance = originals.bookmarkGetInstance;
        LabelService.getInstance = originals.labelServiceGetInstance;
        TableFactoryService.getInstance = originals.tableFactoryGetInstance;
        OverlayService.getInstance = originals.overlayGetInstance;
        PortalNotificationService.getInstance = originals.portalNotificationGetInstance;
        (SearchService as any).INSTANCE = undefined;
    });

    // ========================================================================
    // Singleton / Registration
    // ========================================================================

    describe('getInstance und Registrierung', () => {

        it('liefert dieselbe Instanz (Singleton)', () => {
            expect(SearchService.getInstance()).to.equal(service);
        });

        it('registerSearchDefinition + getSearchDefinition findet die Definition', () => {
            expect(service.getSearchDefinition('Ticket')).to.equal(definition);
        });

        it('getSearchDefinition liefert undefined fuer unbekannten Objekttyp', () => {
            expect(service.getSearchDefinition('Unbekannt')).to.equal(undefined);
        });

        it('registerFormSearch hinterlegt Suchfunktion und TableConfig', () => {
            const searchFn = async () => [];
            const table = { id: 'table-1' } as any;

            service.registerFormSearch('Ticket', searchFn, table);

            expect(service.getFormResultTable('Ticket')).to.equal(table);
        });

        it('getFormResultTable liefert undefined ohne registrierte TableConfig', () => {
            expect(service.getFormResultTable('Ticket')).to.equal(undefined);
        });
    });

    // ========================================================================
    // searchObjects
    // ========================================================================

    describe('searchObjects', () => {

        it('wirft einen Fehler, wenn kein Cache uebergeben wird', async () => {
            await expect(service.searchObjects(undefined as any)).to.be.rejectedWith(
                'No search available'
            );
        });

        it('laedt Objekte mit den aufbereiteten LoadingOptions', async () => {
            const cache = fakeSearchCache({
                criteria: [
                    new FilterCriteria('Title', SearchOperator.CONTAINS,
                        FilterDataType.STRING, FilterType.AND, 'test')
                ]
            });

            const objects = await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            expect(objects).to.deep.equal(loadObjectsResult);
            expect(loadedObjectsCalls).to.have.lengthOf(1);
            // Objekttyp und Collection-Id (cache.id) werden durchgereicht
            expect(loadedObjectsCalls[0][0]).to.equal('Ticket');
            expect(loadedObjectsCalls[0][7]).to.equal('cache-1');
        });

        it('mutiert den uebergebenen Cache nicht (tiefe Kopie)', async () => {
            const cache = fakeSearchCache({
                criteria: [
                    new FilterCriteria('Title', SearchOperator.CONTAINS,
                        FilterDataType.STRING, FilterType.AND, 'test')
                ]
            });
            const originalCriteriaLength = cache.criteria.length;

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            expect(cache.criteria).to.have.lengthOf(originalCriteriaLength);
            expect(cache.result).to.deep.equal([]);
        });

        it('uebergibt sortAttribute/sortDescending an die SearchDefinition', async () => {
            const cache = fakeSearchCache({ sortAttribute: 'Title', sortDescending: true });

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            expect(definition.getLoadingOptionsCalls[0].sortAttribute).to.equal('Title');
            expect(definition.getLoadingOptionsCalls[0].sortDescending).to.equal(true);
        });

        it('ueberschreibt die sortOrder, wenn sort uebergeben wird', async () => {
            const cache = fakeSearchCache();

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                ['Created', false], undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.sortOrder).to.equal('Ticket.Created:up');
        });

        it('setzt limit und searchLimit aus den Parametern', async () => {
            const cache = fakeSearchCache({ limit: 5 });

            await service.searchObjects(cache, undefined, [], 25, 50,
                undefined, undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.limit).to.equal(25);
            expect(loadingOptions.searchLimit).to.equal(50);
        });

        it('faellt auf das Cache-Limit zurueck, wenn kein limit uebergeben wird', async () => {
            const cache = fakeSearchCache({ limit: 17 });

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.limit).to.equal(17);
        });

        it('fuegt DynamicFields zu den Includes hinzu, wenn ein DF-Kriterium existiert', async () => {
            definition.returnedCriteria = [
                new FilterCriteria('DynamicFields.MeinFeld', SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.AND, 'wert')
            ];
            const cache = fakeSearchCache();

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.includes).to.contain(KIXObjectProperty.DYNAMIC_FIELDS);
        });

        it('fuegt additionalIncludes eindeutig (dedupliziert) hinzu', async () => {
            const cache = fakeSearchCache();

            await service.searchObjects(cache, undefined, ['Articles', 'Articles', 'History'],
                undefined, undefined, undefined, undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.includes.filter((i) => i === 'Articles')).to.have.lengthOf(1);
            expect(loadingOptions.includes).to.contain('History');
        });

        it('uebernimmt INCLUDES aus dem aktiven Kontext', async () => {
            activeContext = {
                getAdditionalInformation: (key: string) => (key === 'INCLUDES' ? ['State'] : undefined),
                prepareContextLoadingOptions: async (_t: any, lo: KIXObjectLoadingOptions) => lo
            };
            const cache = fakeSearchCache();

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.includes).to.contain('State');
        });

        it('haengt additionalFilter an die Filter-Kriterien an', async () => {
            const cache = fakeSearchCache({
                criteria: [
                    new FilterCriteria('Title', SearchOperator.CONTAINS,
                        FilterDataType.STRING, FilterType.AND, 'test')
                ]
            });
            const additional = new FilterCriteria('QueueID', SearchOperator.EQUALS,
                FilterDataType.NUMERIC, FilterType.AND, 2);

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, [additional], false);

            const loadingOptions = loadedObjectsCalls[0][2] as KIXObjectLoadingOptions;
            expect(loadingOptions.filter).to.have.lengthOf(2);
            expect(loadingOptions.filter[1].property).to.equal('QueueID');
        });

        it('ersetzt Platzhalter in den Filterwerten', async () => {
            const cache = fakeSearchCache({
                criteria: [
                    new FilterCriteria('OwnerID', SearchOperator.EQUALS,
                        FilterDataType.STRING, FilterType.AND, '<KIX_CURRENT_USER>')
                ]
            });

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            expect(replacedPlaceholders).to.contain('<KIX_CURRENT_USER>');
        });

        it('ersetzt Platzhalter in jedem Element eines Array-Werts', async () => {
            const cache = fakeSearchCache({
                criteria: [
                    new FilterCriteria('OwnerID', SearchOperator.IN,
                        FilterDataType.STRING, FilterType.AND, ['<A>', '<B>'])
                ]
            });

            await service.searchObjects(cache, undefined, [], undefined, undefined,
                undefined, undefined, false);

            expect(replacedPlaceholders).to.deep.equal(['<A>', '<B>']);
        });

        it('setzt das Ergebnis verzoegert am SearchContext (setResult=true)', async () => {
            const context = fakeSearchContextInstance();
            const cache = fakeSearchCache();

            await service.searchObjects(cache, context, [], undefined, undefined,
                undefined, undefined, true, 0);

            // setTimeout(0) muss erst abgearbeitet werden
            await new Promise((resolve) => setTimeout(resolve, 20));

            expect(context.setSearchCacheCalls).to.have.lengthOf(1);
            expect(context.setSearchResultCalls).to.have.lengthOf(1);
            expect(context.setSearchResultCalls[0]).to.deep.equal(loadObjectsResult);
        });

        it('setzt das Ergebnis nicht am Kontext bei setResult=false', async () => {
            const context = fakeSearchContextInstance();
            const cache = fakeSearchCache();

            await service.searchObjects(cache, context, [], undefined, undefined,
                undefined, undefined, false);

            await new Promise((resolve) => setTimeout(resolve, 20));

            expect(context.setSearchCacheCalls).to.have.lengthOf(0);
            expect(context.setSearchResultCalls).to.have.lengthOf(0);
        });
    });

    // ========================================================================
    // prepareCriteria (private) - getestet ueber searchObjects
    // ========================================================================

    describe('prepareCriteria - BETWEEN und WITHIN (ueber searchObjects)', () => {

        async function criteriaFromCache(criteria: FilterCriteria[]): Promise<FilterCriteria[]> {
            definition.returnedCriteria = criteria;
            await service.searchObjects(fakeSearchCache(), undefined, [], undefined, undefined,
                undefined, undefined, false);
            return (loadedObjectsCalls[0][2] as KIXObjectLoadingOptions).filter;
        }

        it('zerlegt BETWEEN in GTE und LTE', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.BETWEEN,
                    FilterDataType.DATETIME, FilterType.AND, ['2026-08-01', '2026-08-31'])
            ]);

            expect(filter).to.have.lengthOf(2);
            expect(filter[0].operator).to.equal(SearchOperator.GREATER_THAN_OR_EQUAL);
            expect(filter[0].value).to.equal('2026-08-01');
            expect(filter[1].operator).to.equal(SearchOperator.LESS_THAN_OR_EQUAL);
            expect(filter[1].value).to.equal('2026-08-31');
        });

        it('vertauscht BETWEEN-Werte, wenn sie in falscher Reihenfolge sind (numerisch)', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('TicketID', SearchOperator.BETWEEN,
                    FilterDataType.NUMERIC, FilterType.AND, [10, 2])
            ]);

            expect(filter[0].value?.toString()).to.equal('2');
            expect(filter[1].value?.toString()).to.equal('10');
        });

        it('vertauscht BETWEEN-Werte, wenn sie in falscher Reihenfolge sind (Datum)', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.BETWEEN,
                    FilterDataType.DATETIME, FilterType.AND, ['2026-08-31', '2026-08-01'])
            ]);

            expect(filter[0].value).to.equal('2026-08-01');
            expect(filter[1].value).to.equal('2026-08-31');
        });

        it('verwirft BETWEEN mit unvollstaendigem Wert', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.BETWEEN,
                    FilterDataType.DATETIME, FilterType.AND, ['2026-08-01'])
            ]);

            expect(filter).to.have.lengthOf(0);
        });

        it('zerlegt WITHIN in GTE und LTE mit zusammengesetzten Werten', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.WITHIN,
                    FilterDataType.DATETIME, FilterType.AND, ['+', 1, 'd', '+', 5, 'd'])
            ]);

            expect(filter).to.have.lengthOf(2);
            expect(filter[0].operator).to.equal(SearchOperator.GREATER_THAN_OR_EQUAL);
            expect(filter[0].value).to.equal('+1d');
            expect(filter[1].operator).to.equal(SearchOperator.LESS_THAN_OR_EQUAL);
            expect(filter[1].value).to.equal('+5d');
        });

        it('vertauscht WITHIN bei gleicher Richtung, wenn der erste Wert groesser ist', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.WITHIN,
                    FilterDataType.DATETIME, FilterType.AND, ['+', 5, 'd', '+', 1, 'd'])
            ]);

            expect(filter[0].value).to.equal('+1d');
            expect(filter[1].value).to.equal('+5d');
        });

        it('vertauscht WITHIN bei unterschiedlichen Vorzeichen, wenn das zweite negativ ist', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.WITHIN,
                    FilterDataType.DATETIME, FilterType.AND, ['+', 1, 'd', '-', 5, 'd'])
            ]);

            expect(filter[0].value).to.equal('-5d');
            expect(filter[1].value).to.equal('+1d');
        });

        it('vertauscht WITHIN nicht, wenn die Einheitenumrechnung die Reihenfolge erfuellt', async () => {
            // 1 Woche (604800s) < 10 Tage (864000s) -> keine Vertauschung
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.WITHIN,
                    FilterDataType.DATETIME, FilterType.AND, ['+', 1, 'w', '+', 10, 'd'])
            ]);

            expect(filter[0].value).to.equal('+1w');
            expect(filter[1].value).to.equal('+10d');
        });

        it('verwirft WITHIN mit nicht-numerischem Wert', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Created', SearchOperator.WITHIN,
                    FilterDataType.DATETIME, FilterType.AND, ['+', 'abc', 'd', '+', 5, 'd'])
            ]);

            expect(filter).to.have.lengthOf(0);
        });

        it('laesst andere Operatoren unveraendert', async () => {
            const filter = await criteriaFromCache([
                new FilterCriteria('Title', SearchOperator.CONTAINS,
                    FilterDataType.STRING, FilterType.AND, 'test')
            ]);

            expect(filter).to.have.lengthOf(1);
            expect(filter[0].operator).to.equal(SearchOperator.CONTAINS);
            expect(filter[0].value).to.equal('test');
        });
    });

    // ========================================================================
    // getLoadingOptions (FormInstance-basiert)
    // ========================================================================

    describe('getLoadingOptions', () => {

        function fakeFormInstance(values: Map<string, any>): any {
            return {
                getObjectType: () => 'Ticket',
                getAllFormFieldValues: () => values,
                getFormField: async (id: string) => ({ property: id.replace('field-', '') })
            };
        }

        it('erzeugt Criteria aus den Formularwerten', async () => {
            const values = new Map<string, any>();
            values.set('field-Title', { value: 'Suchbegriff' });

            const options = await service.getLoadingOptions(fakeFormInstance(values), [], 20);

            expect(options.filter).to.have.lengthOf(1);
            expect(options.filter[0].property).to.equal('Title');
            expect(options.filter[0].value).to.equal('Suchbegriff');
            expect(options.searchLimit).to.equal(20);
        });

        it('ueberspringt leere Formularwerte', async () => {
            const values = new Map<string, any>();
            values.set('field-Title', { value: '' });
            values.set('field-QueueID', { value: null });
            values.set('field-StateID', { value: 2 });

            const options = await service.getLoadingOptions(fakeFormInstance(values), [], 20);

            expect(options.filter).to.have.lengthOf(1);
            expect(options.filter[0].property).to.equal('StateID');
        });

        it('ergaenzt ein NOT_EQUALS-Kriterium fuer excludeObjects', async () => {
            const values = new Map<string, any>();
            values.set('field-Title', { value: 'test' });

            const options = await service.getLoadingOptions(
                fakeFormInstance(values), [fakeKixObject(99)], 20
            );

            const exclude = options.filter.find(
                (c) => c.operator === SearchOperator.NOT_EQUALS
            );
            expect(exclude, 'Exclude-Kriterium fehlt').to.not.equal(undefined);
            expect(exclude!.property).to.equal('TicketID');
            expect(exclude!.value).to.equal('99');
        });

        it('fuegt Links zu Includes und Expands hinzu bei includeLinks=true', async () => {
            const values = new Map<string, any>();
            values.set('field-Title', { value: 'test' });

            const options = await service.getLoadingOptions(fakeFormInstance(values), [], 20, true);

            expect(options.includes).to.contain(KIXObjectProperty.LINKS);
            expect(options.expands).to.contain(KIXObjectProperty.LINKS);
        });
    });

    // ========================================================================
    // searchObjectsFromSearchId / loadSearchCache
    // ========================================================================

    describe('searchObjectsFromSearchId', () => {

        it('laedt die Suche per ID und fuehrt sie aus', async () => {
            allSearches = [fakeSearchCache({ id: 'suche-1' }), fakeSearchCache({ id: 'suche-2' })];

            const objects = await service.searchObjectsFromSearchId('suche-2');

            expect(objects).to.deep.equal(loadObjectsResult);
            expect(loadedObjectsCalls[0][7]).to.equal('suche-2');
        });

        it('wirft, wenn keine Suche mit der ID existiert', async () => {
            allSearches = [fakeSearchCache({ id: 'suche-1' })];

            await expect(service.searchObjectsFromSearchId('unbekannt')).to.be.rejectedWith(
                'No search available'
            );
        });
    });

    describe('loadSearchCache', () => {

        it('liefert eine Kopie der gefundenen Suche', async () => {
            const stored = fakeSearchCache({ id: 'suche-1', name: 'Meine Suche' });
            allSearches = [stored];

            const cache = await service.loadSearchCache('suche-1');

            expect(cache).to.not.equal(undefined);
            expect(cache.id).to.equal('suche-1');
            expect(cache).to.not.equal(stored);
        });

        it('liefert undefined, wenn die Suche nicht existiert', async () => {
            allSearches = [];

            const cache = await service.loadSearchCache('unbekannt');

            expect(cache).to.equal(undefined);
        });
    });

    // ========================================================================
    // getSearchesOfUser / getSearchBookmarks
    // ========================================================================

    describe('getSearchesOfUser', () => {

        it('liefert eigene und geteilte Suchen, sortiert nach Name', async () => {
            allSearches = [
                fakeSearchCache({ id: '1', name: 'Zebra', userId: 99 }),
                fakeSearchCache({ id: '2', name: 'Alpha' }),
                fakeSearchCache({ id: '3', name: 'Mitte', userId: 42 })
            ];

            const searches = await service.getSearchesOfUser();

            expect(searches.map((s) => s.name)).to.deep.equal(['Alpha', 'Mitte']);
        });

        it('filtert Suchen anderer User heraus', async () => {
            allSearches = [
                fakeSearchCache({ id: '1', name: 'Fremd', userId: 99 }),
                fakeSearchCache({ id: '2', name: 'Eigen', userId: 42 })
            ];

            const searches = await service.getSearchesOfUser();

            expect(searches).to.have.lengthOf(1);
            expect(searches[0].name).to.equal('Eigen');
        });

        it('liefert ein leeres Array, wenn der Client nichts liefert', async () => {
            SearchAPIClient.loadAllSearches = (async () => undefined) as any;

            const searches = await service.getSearchesOfUser();

            expect(searches).to.deep.equal([]);
        });
    });

    describe('getSearchBookmarks', () => {

        it('erzeugt Bookmarks mit Suchname und Such-Icon', async () => {
            allSearches = [fakeSearchCache({ id: '1', name: 'Meine Suche', objectType: 'Ticket' })];

            const bookmarks = await service.getSearchBookmarks(false);

            expect(bookmarks).to.have.lengthOf(1);
            expect(bookmarks[0].title).to.equal('Meine Suche');
            expect(bookmarks[0].icon).to.equal('kix-icon-searchtemplate-ticket');
        });

        it('stellt bei geteilten Suchen den User voran', async () => {
            allSearches = [
                fakeSearchCache({
                    id: '1', name: 'Geteilt', userId: 7, userDisplayText: 'kollege'
                })
            ];

            const bookmarks = await service.getSearchBookmarks(false);

            expect(bookmarks[0].title).to.equal('(kollege) - Geteilt');
        });

        it('publiziert die Bookmarks bei publish=true', async () => {
            allSearches = [fakeSearchCache({ id: '1', name: 'Suche' })];

            await service.getSearchBookmarks(true);

            expect(publishedBookmarks).to.have.lengthOf(1);
            expect(publishedBookmarks[0][0]).to.equal('search');
        });

        it('publiziert nicht bei publish=false', async () => {
            allSearches = [fakeSearchCache({ id: '1', name: 'Suche' })];

            await service.getSearchBookmarks(false);

            expect(publishedBookmarks).to.have.lengthOf(0);
        });

        it('filtert bei userOnly=true fremde Suchen heraus', async () => {
            allSearches = [
                fakeSearchCache({ id: '1', name: 'Fremd', userId: 99 }),
                fakeSearchCache({ id: '2', name: 'Eigen', userId: 42 })
            ];

            const bookmarks = await service.getSearchBookmarks(false, true);

            expect(bookmarks).to.have.lengthOf(1);
            expect(bookmarks[0].title).to.equal('Eigen');
        });
    });

    // ========================================================================
    // getSearchIcon
    // ========================================================================

    describe('getSearchIcon', () => {

        const cases: Array<[string, string]> = [
            [KIXObjectType.TICKET, 'kix-icon-searchtemplate-ticket'],
            [KIXObjectType.CONFIG_ITEM, 'kix-icon-searchtemplate-ci'],
            [KIXObjectType.CONTACT, 'kix-icon-searchtemplate-contact'],
            [KIXObjectType.ORGANISATION, 'kix-icon-searchtemplate-organisation'],
            [KIXObjectType.FAQ_ARTICLE, 'kix-icon-searchtemplate-faq']
        ];

        cases.forEach(([objectType, expectedIcon]) => {

            it(`liefert fuer ${objectType} das Icon ${expectedIcon}`, () => {
                expect(service.getSearchIcon(objectType)).to.equal(expectedIcon);
            });
        });

        it('liefert fuer einen unbekannten Objekttyp das Unknown-Icon', () => {
            expect(service.getSearchIcon('Unbekannt')).to.equal('kix-icon-unknown');
        });
    });

    // ========================================================================
    // executeSearchCache
    // ========================================================================

    describe('executeSearchCache', () => {

        it('fuehrt einen uebergebenen Cache direkt aus', async () => {
            const cache = fakeSearchCache({ id: 'direkt' });

            const objects = await service.executeSearchCache(
                undefined, undefined, cache, undefined, false, [], undefined, undefined,
                undefined, undefined, false
            );

            expect(objects).to.deep.equal(loadObjectsResult);
            expect(loadedObjectsCalls[0][7]).to.equal('direkt');
        });

        it('laedt den Cache per ID, wenn kein Cache uebergeben wird', async () => {
            allSearches = [fakeSearchCache({ id: 'per-id' })];

            await service.executeSearchCache('per-id', undefined, undefined, undefined, false,
                [], undefined, undefined, undefined, undefined, false);

            expect(loadedObjectsCalls[0][7]).to.equal('per-id');
        });

        it('laedt den Cache per Name, wenn ID nicht gefunden wird', async () => {
            allSearches = [fakeSearchCache({ id: 'x', name: 'Meine Suche' })];

            await service.executeSearchCache('unbekannt', 'Meine Suche', undefined, undefined,
                false, [], undefined, undefined, undefined, undefined, false);

            expect(loadedObjectsCalls[0][7]).to.equal('x');
        });
    });

    // ========================================================================
    // executePrimarySearch / executeFullTextSearch
    // ========================================================================

    describe('executePrimarySearch', () => {

        it('oeffnet den Detail-Kontext bei genau einem Treffer', async () => {
            loadObjectsResult = [fakeKixObject(7)];
            contextDescriptors = [
                { contextId: 'ticket-details', kixObjectTypes: ['Ticket'], contextMode: ContextMode.DETAILS }
            ];

            const objects = await service.executePrimarySearch('Ticket', 'suche');

            expect(objects).to.have.lengthOf(1);
            expect(setActiveContextCalls).to.have.lengthOf(1);
            expect(setActiveContextCalls[0][0]).to.equal('ticket-details');
            expect(setActiveContextCalls[0][1]).to.equal(7);
        });

        it('setzt ein PRIMARY-Kriterium mit dem Suchwert', async () => {
            loadObjectsResult = [fakeKixObject(7)];
            contextDescriptors = [];

            await service.executePrimarySearch('Ticket', 'mein-suchwert');

            const criteria = definition.prepareFormFilterCriteriaCalls[0];
            expect(criteria[0].property).to.equal(SearchProperty.PRIMARY);
            expect(criteria[0].value).to.equal('mein-suchwert');
            expect(criteria[0].operator).to.equal(SearchOperator.LIKE);
        });

        it('faellt auf die Volltextsuche zurueck bei mehreren Treffern', async () => {
            loadObjectsResult = [fakeKixObject(1), fakeKixObject(2)];
            let fulltextCalledWith: any;
            (service as any).executeFullTextSearch = async (
                objectType: string, value: string, setContext: boolean
            ) => {
                fulltextCalledWith = { objectType, value, setContext };
                return [];
            };

            await service.executePrimarySearch('Ticket', 'suche');

            expect(fulltextCalledWith).to.deep.equal({
                objectType: 'Ticket', value: 'suche', setContext: true
            });
        });

        it('faellt auf die Volltextsuche zurueck bei keinem Treffer', async () => {
            loadObjectsResult = [];
            let fulltextCalled = false;
            (service as any).executeFullTextSearch = async () => {
                fulltextCalled = true;
                return [];
            };

            await service.executePrimarySearch('Ticket', 'suche');

            expect(fulltextCalled).to.equal(true);
        });

        it('zeigt ein Overlay, wenn die Volltextsuche fehlschlaegt', async () => {
            loadObjectsResult = [];
            (service as any).executeFullTextSearch = async () => {
                throw new Error('Suche fehlgeschlagen');
            };

            await service.executePrimarySearch('Ticket', 'suche');

            expect(openedOverlays).to.have.lengthOf(1);
        });

        it('beendet das App-Loading nach der Suche', async () => {
            loadObjectsResult = [fakeKixObject(7)];
            contextDescriptors = [];

            await service.executePrimarySearch('Ticket', 'suche');

            const loadingOff = publishedEvents.find(
                (e) => e.event === ApplicationEvent.APP_LOADING && e.data?.loading === false
            );
            expect(loadingOff, 'APP_LOADING(false) wurde nicht publiziert').to.not.equal(undefined);
        });
    });

    describe('executeFullTextSearch', () => {

        it('nutzt die Default-Suche und ersetzt deren FULLTEXT-Kriterium', async () => {
            defaultUserSearch = fakeSearchCache({
                id: 'default',
                criteria: [
                    new FilterCriteria(SearchProperty.FULLTEXT, SearchOperator.LIKE,
                        FilterDataType.STRING, FilterType.AND, 'alt'),
                    new FilterCriteria('QueueID', SearchOperator.EQUALS,
                        FilterDataType.NUMERIC, FilterType.AND, 2)
                ]
            });

            await service.executeFullTextSearch('Ticket', 'neu', false);

            const criteria = definition.prepareFormFilterCriteriaCalls[0];
            const fulltextCriteria = criteria.filter(
                (c) => c.property === SearchProperty.FULLTEXT
            );
            // nur EIN FULLTEXT-Kriterium (das alte wurde entfernt)
            expect(fulltextCriteria).to.have.lengthOf(1);
            expect(fulltextCriteria[0].value).to.equal('neu');
            // bestehendes Kriterium bleibt erhalten
            expect(criteria.some((c) => c.property === 'QueueID')).to.equal(true);
        });

        it('erzeugt eine leere Suche, wenn keine Default-Suche existiert', async () => {
            defaultUserSearch = null;

            const objects = await service.executeFullTextSearch('Ticket', 'suchwert', false);

            expect(objects).to.deep.equal(loadObjectsResult);
            const criteria = definition.prepareFormFilterCriteriaCalls[0];
            expect(criteria).to.have.lengthOf(1);
            expect(criteria[0].property).to.equal(SearchProperty.FULLTEXT);
        });

        it('setzt den Such-Kontext und dessen Cache bei setContext=true', async () => {
            const context = fakeSearchContextInstance();
            activeContext = context;
            contextDescriptors = [
                { contextId: 'search-ticket-context', kixObjectTypes: ['Ticket'] }
            ];

            await service.executeFullTextSearch('Ticket', 'suchwert', true);

            expect(setActiveContextCalls).to.have.lengthOf(1);
            expect(context.setSearchCacheCalls).to.have.lengthOf(1);
            expect(context.setSearchCacheCalls[0].fulltextValue).to.equal('suchwert');
        });
    });

    // ========================================================================
    // executeUserFulltextSearch
    // ========================================================================

    describe('executeUserFulltextSearch', () => {

        it('startet APP_LOADING und sucht ueber den passenden Such-Kontext', async () => {
            activeContext = { descriptor: { kixObjectTypes: ['Ticket'] } };
            contextDescriptors = [
                { contextId: 'search-ticket-context', kixObjectTypes: ['Ticket'] }
            ];
            let primarySearchCalledWith: any;
            (service as any).executePrimarySearch = async (objectType: string, value: string) => {
                primarySearchCalledWith = { objectType, value };
                return [];
            };

            await service.executeUserFulltextSearch('suchwert');

            expect(
                publishedEvents.some(
                    (e) => e.event === ApplicationEvent.APP_LOADING && e.data?.loading === true
                ),
                'APP_LOADING(true) wurde nicht publiziert'
            ).to.equal(true);
            expect(primarySearchCalledWith).to.deep.equal({
                objectType: 'Ticket', value: 'suchwert'
            });
        });

        it('sucht nicht, wenn kein Suchwert uebergeben wird', async () => {
            activeContext = { descriptor: { kixObjectTypes: ['Ticket'] } };
            contextDescriptors = [
                { contextId: 'search-ticket-context', kixObjectTypes: ['Ticket'] }
            ];
            let primarySearchCalled = false;
            (service as any).executePrimarySearch = async () => {
                primarySearchCalled = true;
                return [];
            };

            await service.executeUserFulltextSearch(undefined);

            expect(primarySearchCalled).to.equal(false);
        });

        it('zeigt ein Overlay, wenn die Suche fehlschlaegt', async () => {
            activeContext = { descriptor: { kixObjectTypes: ['Ticket'] } };
            contextDescriptors = [
                { contextId: 'search-ticket-context', kixObjectTypes: ['Ticket'] }
            ];
            (service as any).executePrimarySearch = async () => {
                throw new Error('Fehler bei der Suche');
            };

            await service.executeUserFulltextSearch('suchwert');

            expect(openedOverlays).to.have.lengthOf(1);
        });
    });

    // ========================================================================
    // createSearchTableWidget / setSearchCacheAsDefault
    // ========================================================================

    describe('createSearchTableWidget', () => {

        it('erzeugt ein Widget mit Tabellenkonfiguration fuer eine gefundene Suche', async () => {
            allSearches = [fakeSearchCache({ id: 'suche-1', name: 'Meine Suche' })];

            const widget = await service.createSearchTableWidget('suche-1', 'Widget-Name');

            expect(widget, 'Widget wurde nicht erzeugt').to.not.equal(undefined);
            expect(widget.configuration.title).to.equal('Meine Suche');
        });

        it('liefert undefined, wenn die Suche nicht existiert', async () => {
            allSearches = [];

            const widget = await service.createSearchTableWidget('unbekannt', 'Widget');

            expect(widget).to.equal(undefined);
        });
    });

    describe('setSearchCacheAsDefault', () => {

        it('delegiert an den SearchAPIClient', async () => {
            let savedSearch: SearchCache | undefined;
            SearchAPIClient.saveSearchAsDefault = (async (search: SearchCache) => {
                savedSearch = search;
            }) as any;

            const cache = fakeSearchCache({ id: 'default-werden' });
            await service.setSearchCacheAsDefault(cache);

            expect(savedSearch).to.equal(cache);
        });
    });
});