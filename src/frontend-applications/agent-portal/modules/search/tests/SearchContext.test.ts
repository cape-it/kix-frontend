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
import { SearchContext } from '../webapp/core/SearchContext';
import { SearchAPIClient } from '../../../api-client/search/Search';
import { BrowserUtil } from '../../base-components/webapp/core/BrowserUtil';
import { ContextService } from '../../base-components/webapp/core/ContextService';
import { EventService } from '../../base-components/webapp/core/EventService';
import { LabelService } from '../../base-components/webapp/core/LabelService';
import { TableFactoryService } from '../../table/webapp/core/factory/TableFactoryService';
import { TranslationService } from '../../translation/webapp/core/TranslationService';
import { AgentService } from '../../user/webapp/core/AgentService';
import { SearchCache } from '../model/SearchCache';
import { SearchEvent } from '../model/SearchEvent';
import { SearchService } from '../webapp/core/SearchService';

chai.use(chaiAsPromised);
const expect = chai.expect;

// ============================================================================
// Test-Subklasse (SearchContext ist abstrakt)
// ============================================================================

class TestSearchContext extends SearchContext { }

// ============================================================================
// Test-Factories
// ============================================================================

function fakeDescriptor(contextId: string = 'TestSearchContext'): any {
    return {
        contextId,
        urlPaths: ['/search'],
        kixObjectTypes: ['Ticket'],
        contextMode: undefined,
        icon: 'kix-icon-search',
        displayText: 'Translatable#Search'
    };
}

function fakeSearchCache(overrides: Partial<SearchCache> = {}): SearchCache {
    const cache = new SearchCache(
        overrides.id ?? 'cache-1',
        'TestSearchContext',
        'Ticket',
        [],
        [],
        null
    );
    if (overrides.name !== undefined) { cache.name = overrides.name; }
    if (overrides.userId !== undefined) { cache.userId = overrides.userId; }
    if (overrides.userDisplayText !== undefined) {
        cache.userDisplayText = overrides.userDisplayText;
    }
    return cache;
}

function createContext(): TestSearchContext {
    return new TestSearchContext(fakeDescriptor());
}

// ============================================================================
// Suite
// ============================================================================

describe('SearchContext', () => {

    // Original-Referenzen fuer die Wiederherstellung
    const originals = {
        searchServiceGetInstance: SearchService.getInstance,
        contextServiceGetInstance: ContextService.getInstance,
        eventServiceGetInstance: EventService.getInstance,
        labelServiceGetInstance: LabelService.getInstance,
        tableFactoryGetInstance: TableFactoryService.getInstance,
        agentServiceGetInstance: AgentService.getInstance,
        translationTranslate: TranslationService.translate,
        searchApiClientLoadDefault: SearchAPIClient.loadDefaultUserSearch,
        searchApiClientSave: SearchAPIClient.saveSearch,
        searchApiClientDelete: SearchAPIClient.deleteSearch,
        searchApiClientDeleteDefault: SearchAPIClient.deleteUserDefaultSearch,
        browserUtilOpenErrorOverlay: BrowserUtil.openErrorOverlay
    };

    // Aufgezeichnete Aufrufe
    let publishedEvents: Array<{ event: string; data: any }>;
    let savedSearches: Array<{ search: SearchCache; share: boolean }>;
    let deletedSearchIds: string[];
    let deletedDefaultObjectTypes: string[];
    let executeSearchCacheCalls: any[];
    let searchObjectsCalls: any[];
    let getSearchBookmarksCalls: boolean[];
    let deleteContextTablesCalls: any[];
    let setDocumentHistoryCalls: any[];
    let errorOverlays: string[];
    let defaultUserSearchResult: SearchCache | null;

    before(() => {
        // Translation: Identitaet (Template-Strings werden 1:1 zurueckgegeben)
        TranslationService.translate = (async (text: string) => text) as any;
    });

    beforeEach(() => {
        publishedEvents = [];
        savedSearches = [];
        deletedSearchIds = [];
        deletedDefaultObjectTypes = [];
        executeSearchCacheCalls = [];
        searchObjectsCalls = [];
        getSearchBookmarksCalls = [];
        deleteContextTablesCalls = [];
        setDocumentHistoryCalls = [];
        errorOverlays = [];
        defaultUserSearchResult = null;

        EventService.getInstance = (() => ({
            publish: (event: string, data: any) => publishedEvents.push({ event, data }),
            subscribe: () => null,
            unsubscribe: () => null
        })) as any;

        ContextService.getInstance = (() => ({
            getActiveContext: () => undefined,
            getContextExtensions: () => [],
            hasContextInstance: () => false,
            setDocumentHistory: (...args: any[]) => setDocumentHistoryCalls.push(args)
        })) as any;

        SearchService.getInstance = (() => ({
            executeSearchCache: async (...args: any[]) => {
                executeSearchCacheCalls.push(args);
            },
            getSearchBookmarks: async (reload?: boolean) => {
                getSearchBookmarksCalls.push(Boolean(reload));
                return [];
            },
            searchObjects: async (...args: any[]) => {
                searchObjectsCalls.push(args);
            }
        })) as any;

        LabelService.getInstance = (() => ({
            getObjectName: async (objectType: string) => `Objektname-${objectType}`
        })) as any;

        TableFactoryService.getInstance = (() => ({
            deleteContextTables: (...args: any[]) => deleteContextTablesCalls.push(args)
        })) as any;

        AgentService.getInstance = (() => ({
            getCurrentUser: async () => ({ UserID: 42, UserLogin: 'agent-login' })
        })) as any;

        SearchAPIClient.loadDefaultUserSearch = (async () => defaultUserSearchResult) as any;
        SearchAPIClient.saveSearch = (async (search: SearchCache, share: boolean) => {
            savedSearches.push({ search, share });
        }) as any;
        SearchAPIClient.deleteSearch = (async (id: string) => {
            deletedSearchIds.push(id);
        }) as any;
        SearchAPIClient.deleteUserDefaultSearch = (async (objectType: string) => {
            deletedDefaultObjectTypes.push(objectType);
        }) as any;
        BrowserUtil.openErrorOverlay = ((message: string) => {
            errorOverlays.push(message);
        }) as any;
    });

    after(() => {
        SearchService.getInstance = originals.searchServiceGetInstance;
        ContextService.getInstance = originals.contextServiceGetInstance;
        EventService.getInstance = originals.eventServiceGetInstance;
        LabelService.getInstance = originals.labelServiceGetInstance;
        TableFactoryService.getInstance = originals.tableFactoryGetInstance;
        AgentService.getInstance = originals.agentServiceGetInstance;
        TranslationService.translate = originals.translationTranslate;
        SearchAPIClient.loadDefaultUserSearch = originals.searchApiClientLoadDefault;
        SearchAPIClient.saveSearch = originals.searchApiClientSave;
        SearchAPIClient.deleteSearch = originals.searchApiClientDelete;
        SearchAPIClient.deleteUserDefaultSearch = originals.searchApiClientDeleteDefault;
        BrowserUtil.openErrorOverlay = originals.browserUtilOpenErrorOverlay;
    });

    // ========================================================================
    // getTableId
    // ========================================================================

    describe('getTableId', () => {

        it('erzeugt eine ID mit dem Typ-Praefix und cached sie', () => {
            const context = createContext();

            const first = context.getTableId('Ticket');
            const second = context.getTableId('Ticket');

            expect(first).to.be.a('string').that.is.not.empty;
            expect(first).to.contain('search-table-Ticket');
            // zweiter Aufruf liefert dieselbe (gecachte) ID, auch fuer anderen Typ
            expect(second).to.equal(first);
            expect(context.getTableId('Article')).to.equal(first);
        });

        it('liefert je Kontext-Instanz unterschiedliche IDs', () => {
            const contextA = createContext();
            const contextB = createContext();

            expect(contextA.getTableId('Ticket')).to.not.equal(contextB.getTableId('Ticket'));
        });
    });

    // ========================================================================
    // getSearchCache / setSearchCache
    // ========================================================================

    describe('setSearchCache', () => {

        it('setzt den Cache und publiziert SEARCH_CACHE_CHANGED + DocumentHistory', () => {
            const context = createContext();
            const cache = fakeSearchCache({ id: 'cache-1' });

            context.setSearchCache(cache);

            expect(context.getSearchCache()).to.not.equal(undefined);
            expect(context.getSearchCache().id).to.equal('cache-1');
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SEARCH_CACHE_CHANGED)
            ).to.equal(true);
            expect(setDocumentHistoryCalls.length).to.equal(1);
        });

        it('ignoriert einen Cache mit gleicher id (kein Event)', () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));
            publishedEvents = [];
            setDocumentHistoryCalls = [];

            context.setSearchCache(fakeSearchCache({ id: 'cache-1', name: 'anderer Name' }));

            expect(publishedEvents.length).to.equal(0);
            expect(setDocumentHistoryCalls.length).to.equal(0);
            // urspruenglicher Cache bleibt
            expect(context.getSearchCache().name).to.not.equal('anderer Name');
        });

        it('ersetzt einen Cache mit unterschiedlicher id (neues Event)', () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));
            publishedEvents = [];

            context.setSearchCache(fakeSearchCache({ id: 'cache-2' }));

            expect(context.getSearchCache().id).to.equal('cache-2');
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SEARCH_CACHE_CHANGED)
            ).to.equal(true);
        });

        it('klont den uebergebenen Cache (SearchCache.create)', () => {
            const context = createContext();
            const cache = fakeSearchCache({ id: 'cache-1' });

            context.setSearchCache(cache);

            // gesetzter Cache ist eine Kopie, nicht dieselbe Instanz
            expect(context.getSearchCache()).to.not.equal(cache);
            expect(context.getSearchCache().id).to.equal(cache.id);
        });
    });

    // ========================================================================
    // initContext
    // ========================================================================

    describe('initContext', () => {

        it('laedt die Default-User-Suche, wenn keine urlParams uebergeben werden', async () => {
            const context = createContext();
            defaultUserSearchResult = fakeSearchCache({ id: 'default-cache' });

            await context.initContext(undefined as any);

            expect(context.getSearchCache()).to.not.equal(undefined);
            expect(context.getSearchCache().id).to.equal('default-cache');
        });

        it('erzeugt einen leeren Cache, wenn keine Default-Suche existiert', async () => {
            const context = createContext();
            defaultUserSearchResult = null;

            await context.initContext(undefined as any);

            expect(context.getSearchCache()).to.not.equal(undefined);
            expect(context.getSearchCache().objectType).to.equal('Ticket');
            expect(context.getSearchCache().criteria).to.deep.equal([]);
        });

        it('fuehrt einen Search-Parameter aus der URL sofort aus (executeSearchCache)', async () => {
            const context = createContext();
            const cache = fakeSearchCache({ id: 'url-cache' });
            const urlParams = new URLSearchParams();
            urlParams.set('search', encodeURIComponent(JSON.stringify(cache)));

            await context.initContext(urlParams);

            expect(executeSearchCacheCalls.length).to.equal(1);
            // keine Default-Suche geladen
            expect(context.getSearchCache()).to.equal(undefined);
        });

        it('faellt bei ungueltigem search-URL-Parameter auf einen leeren Cache zurueck', async () => {
            const context = createContext();
            const urlParams = new URLSearchParams();
            urlParams.set('search', 'kein-json{');

            await context.initContext(urlParams);

            expect(context.getSearchCache()).to.not.equal(undefined);
            expect(context.getSearchCache().objectType).to.equal('Ticket');
            expect(executeSearchCacheCalls.length).to.equal(0);
        });

        it('laedt weder Default noch URL-Suche bei urlParams ohne search-Parameter', async () => {
            const context = createContext();
            const urlParams = new URLSearchParams();
            urlParams.set('foo', 'bar');

            await context.initContext(urlParams);

            expect(context.getSearchCache()).to.equal(undefined);
            expect(executeSearchCacheCalls.length).to.equal(0);
        });
    });

    // ========================================================================
    // getUrl
    // ========================================================================

    describe('getUrl', () => {

        it('liefert den urlPath mit search-Parameter, wenn ein Cache gesetzt ist', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1', name: 'Meine Suche' }));

            const url = await context.getUrl();

            expect(url).to.contain('/search?search=');
            const encoded = decodeURIComponent(url.split('search=')[1]);
            const parsed = JSON.parse(encoded);
            expect(parsed.id).to.equal('cache-1');
            expect(parsed.name).to.equal('Meine Suche');
            // result wird vor der Serialisierung entfernt
            expect(parsed.result).to.deep.equal([]);
        });

        it('liefert nur den urlPath, wenn kein Cache gesetzt ist', async () => {
            const context = createContext();

            const url = await context.getUrl();

            expect(url).to.equal('/search');
        });

        it('liefert einen leeren String, wenn der Descriptor keine urlPaths hat', async () => {
            const context = new TestSearchContext({
                ...fakeDescriptor(),
                urlPaths: []
            } as any);
            context.setSearchCache(fakeSearchCache());

            const url = await context.getUrl();

            expect(url).to.equal('');
        });
    });

    // ========================================================================
    // getIcon / getDisplayText / getCollectionId
    // ========================================================================

    describe('getIcon', () => {

        it('liefert immer das Search-Icon', () => {
            const context = createContext();
            expect(context.getIcon()).to.equal('kix-icon-search');
        });
    });

    describe('getDisplayText', () => {

        it('liefert "Search", wenn kein Cache gesetzt ist', async () => {
            const context = createContext();

            const text = await context.getDisplayText();

            expect(text).to.equal('Translatable#Search');
        });
    });

    describe('getCollectionId', () => {

        it('liefert undefined ohne Cache', () => {
            const context = createContext();
            expect(context.getCollectionId()).to.equal(undefined);
        });

        it('liefert die Cache-id, wenn ein Cache gesetzt ist', () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-42' }));
            expect(context.getCollectionId()).to.equal('cache-42');
        });
    });

    // ========================================================================
    // saveCache
    // ========================================================================

    describe('saveCache', () => {

        it('speichert ohne share und entfernt userId/userDisplayText', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({
                id: 'cache-1', userId: 99, userDisplayText: 'someone'
            }));

            await context.saveCache('', 'Neuer Name', false);

            expect(savedSearches.length).to.equal(1);
            expect(savedSearches[0].share).to.equal(false);
            expect(savedSearches[0].search.name).to.equal('Neuer Name');
            expect(savedSearches[0].search.userId).to.equal(undefined);
            expect(savedSearches[0].search.userDisplayText).to.equal(undefined);
            // ohne id wird eine neue Cache-id generiert (SearchCache.create(cache, !id))
            expect(savedSearches[0].search.id).to.not.equal('cache-1');
            // Event publiziert
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SAVE_SEARCH_FINISHED)
            ).to.equal(true);
            // interner Cache wurde aktualisiert
            expect(context.getSearchCache().name).to.equal('Neuer Name');
        });

        it('speichert mit vorhandener id (Update) und behaelt die id', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.saveCache('cache-1', 'Update-Name', false);

            expect(savedSearches[0].search.id).to.equal('cache-1');
            expect(savedSearches[0].search.name).to.equal('Update-Name');
        });

        it('setzt bei share=true userId und userDisplayText vom aktuellen User', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.saveCache('cache-1', 'Shared', true);

            expect(savedSearches[0].share).to.equal(true);
            expect(savedSearches[0].search.userId).to.equal(42);
            expect(savedSearches[0].search.userDisplayText).to.equal('agent-login');
        });

        it('zeigt ein Error-Overlay, wenn saveSearch fehlschlaegt', async () => {
            SearchAPIClient.saveSearch = (async () => {
                throw new Error('Backend nicht erreichbar');
            }) as any;

            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.saveCache('cache-1', 'Fehlerfall', false);

            expect(errorOverlays).to.deep.equal(['Backend nicht erreichbar']);
            // Event wird trotzdem publiziert (kein throw nach catch)
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SAVE_SEARCH_FINISHED)
            ).to.equal(true);
        });

        it('macht nichts, wenn kein Cache gesetzt ist', async () => {
            const context = createContext();

            await context.saveCache('irgend', 'Name', false);

            expect(savedSearches.length).to.equal(0);
            expect(publishedEvents.length).to.equal(0);
        });
    });

    // ========================================================================
    // deleteSearch
    // ========================================================================

    describe('deleteSearch', () => {

        it('loescht die Suche und laedt die Bookmarks neu', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1', name: 'Zu loeschen' }));
            defaultUserSearchResult = fakeSearchCache({ id: 'anderer-default' });

            await context.deleteSearch();

            expect(deletedSearchIds).to.deep.equal(['cache-1']);
            // geloeschte Suche war NICHT der Default -> kein Default-DELETE
            expect(deletedDefaultObjectTypes.length).to.equal(0);
            expect(getSearchBookmarksCalls).to.deep.equal([true]);
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SEARCH_DELETED)
            ).to.equal(true);
        });

        it('loescht zusaetzlich die Default-Suche, wenn die geloeschte Suche der Default war', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1', name: 'Default-Suche' }));
            defaultUserSearchResult = fakeSearchCache({ id: 'cache-1' });

            await context.deleteSearch();

            expect(deletedSearchIds).to.deep.equal(['cache-1']);
            expect(deletedDefaultObjectTypes).to.deep.equal(['Ticket']);
        });

        it('macht nichts, wenn kein Cache gesetzt ist', async () => {
            const context = createContext();

            await context.deleteSearch();

            expect(deletedSearchIds.length).to.equal(0);
            expect(publishedEvents.length).to.equal(0);
        });

        it('macht nichts, wenn der Cache keinen Namen hat (nie gespeichert)', async () => {
            const context = createContext();
            const cache = fakeSearchCache({ id: 'cache-1' });
            cache.name = null as any;
            context.setSearchCache(cache);

            await context.deleteSearch();

            expect(deletedSearchIds.length).to.equal(0);
        });

        it('loescht trotzdem, wenn loadDefaultUserSearch fehlschlaegt', async () => {
            SearchAPIClient.loadDefaultUserSearch = (async () => {
                throw new Error('Fehler');
            }) as any;

            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1', name: 'Suche' }));

            await context.deleteSearch();

            expect(deletedSearchIds).to.deep.equal(['cache-1']);
            // Default-Status unbekannt -> kein Default-DELETE
            expect(deletedDefaultObjectTypes.length).to.equal(0);
        });
    });

    // ========================================================================
    // setSearchResult / resetSearch
    // ========================================================================

    describe('setSearchResult', () => {

        it('setzt das Ergebnis in den Cache und die Objektliste', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            const objects = [
                { ObjectId: 1, KIXObjectType: 'Ticket' },
                { ObjectId: 2, KIXObjectType: 'Ticket' }
            ] as any[];
            await context.setSearchResult(objects);

            expect(context.getSearchCache().result).to.have.lengthOf(2);
            const objectList = await context.getObjectList('Ticket');
            expect(objectList).to.have.lengthOf(2);
        });
    });

    describe('resetSearch', () => {

        it('setzt den Cache zurueck und publiziert SEARCH_DELETED + DocumentHistory', () => {
            const context = createContext();
            const cache = fakeSearchCache({ id: 'cache-1' });
            context.setSearchCache(cache);
            publishedEvents = [];
            setDocumentHistoryCalls = [];

            context.resetSearch();

            expect(context.getSearchCache().result).to.deep.equal([]);
            expect(
                publishedEvents.some((e) => e.event === SearchEvent.SEARCH_DELETED)
            ).to.equal(true);
            expect(setDocumentHistoryCalls.length).to.equal(1);
        });
    });

    // ========================================================================
    // setSortOrder / reloadObjectList
    // ========================================================================

    describe('setSortOrder', () => {

        it('setzt die Sortierung und sucht neu (reload=true)', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.setSortOrder('Ticket', 'Title', true, true);

            expect(searchObjectsCalls.length).to.equal(1);
            expect(searchObjectsCalls[0][0].id).to.equal('cache-1');
        });

        it('sucht nicht neu bei reload=false', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.setSortOrder('Ticket', 'Title', false, false);

            expect(searchObjectsCalls.length).to.equal(0);
        });
    });

    describe('reloadObjectList', () => {

        it('sucht neu, wenn zuvor eine Suche ausgefuehrt wurde', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));
            await context.setSearchResult([]);

            await context.reloadObjectList('Ticket' as any);

            expect(searchObjectsCalls.length).to.equal(1);
        });

        it('sucht nicht, wenn noch keine Suche ausgefuehrt wurde', async () => {
            const context = createContext();
            context.setSearchCache(fakeSearchCache({ id: 'cache-1' }));

            await context.reloadObjectList('Ticket' as any);

            expect(searchObjectsCalls.length).to.equal(0);
        });
    });

    // ========================================================================
    // destroy
    // ========================================================================

    describe('destroy', () => {

        it('loescht die Tabellen-Zustaende, wenn keine weitere Instanz offen ist', async () => {
            const context = createContext();

            await context.destroy();

            expect(deleteContextTablesCalls.length).to.equal(1);
            expect(deleteContextTablesCalls[0][0]).to.equal(context.instanceId);
        });

        it('loescht die Tabellen-Zustaende nicht, wenn weitere Instanzen offen sind', async () => {
            ContextService.getInstance = (() => ({
                getActiveContext: () => undefined,
                getContextExtensions: () => [],
                hasContextInstance: () => true,
                setDocumentHistory: () => null
            })) as any;

            const context = createContext();

            await context.destroy();

            expect(deleteContextTablesCalls.length).to.equal(0);
        });
    });
});