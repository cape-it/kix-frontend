/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { SearchService } from './SearchService';
import { TranslationService } from '../../../../modules/translation/webapp/core/TranslationService';
import { Context } from '../../../../model/Context';
import { ObjectIcon } from '../../../icon/model/ObjectIcon';
import { SearchCache } from '../../model/SearchCache';
import { ContextService } from '../../../base-components/webapp/core/ContextService';
import { IdService } from '../../../../model/IdService';
import { LabelService } from '../../../base-components/webapp/core/LabelService';
import { BrowserUtil } from '../../../base-components/webapp/core/BrowserUtil';
import { EventService } from '../../../base-components/webapp/core/EventService';
import { SearchEvent } from '../../model/SearchEvent';
import { KIXObject } from '../../../../model/kix/KIXObject';
import { TableFactoryService } from '../../../table/webapp/core/factory/TableFactoryService';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { AgentService } from '../../../user/webapp/core/AgentService';
import { SearchAPIClient } from '../../../../api-client/search/Search';

export abstract class SearchContext extends Context {

    protected searchCache: SearchCache;
    private tableId: string;
    private searchDone: boolean;

    public getTableId(type: string): string {
        if (!this.tableId) {
            // use instance specific id for separate table-sort of eahc opened search tab
            this.tableId = IdService.generateDateBasedId(`search-table-${type}`);
        }
        return this.tableId;
    }

    public getSearchCache(): SearchCache {
        return this.searchCache;
    }

    public async initContext(urlParams: URLSearchParams): Promise<void> {
        await super.initContext(urlParams);

        if (urlParams) {
            if (urlParams.has('search')) {
                try {
                    const cache = JSON.parse(decodeURIComponent(urlParams.get('search')));
                    const searchCache = SearchCache.create(cache);
                    await SearchService.getInstance().executeSearchCache(null, null, searchCache, this,
                        false, undefined, undefined, undefined, undefined, undefined,
                        true, 1 // set cache and result, but do it instantly
                    );
                } catch (error) {
                    console.error(error);
                    this.setSearchCache(
                        new SearchCache(
                            IdService.generateDateBasedId(), this.descriptor.contextId,
                            this.descriptor.kixObjectTypes[0], [], [], null
                        )
                    );
                }
            }
        } else {
            const searchCache = await SearchAPIClient.loadDefaultUserSearch(
                this.descriptor.kixObjectTypes[0]
            ) || new SearchCache(
                IdService.generateDateBasedId(), this.descriptor.contextId,
                this.descriptor.kixObjectTypes[0], [], [], null
            );
            this.setSearchCache(searchCache);
        }
    }

    public async getUrl(): Promise<string> {
        let url: string = '';
        if (Array.isArray(this.descriptor.urlPaths) && this.descriptor.urlPaths.length) {
            url = this.descriptor.urlPaths[0];
            const params = [];
            if (this.searchCache) {
                const cache = JSON.stringify({ ...this.searchCache, result: [] });
                params.push(`search=${encodeURIComponent(cache)}`);
            }

            if (params.length) {
                url += `?${params.join('&')}`;
            }
        }
        return url;
    }

    public async destroy(): Promise<void> {
        super.destroy();
        // remove all table-states if no other instance of this context is open, to "reset" sort
        if (!ContextService.getInstance().hasContextInstance(this.contextId)) {
            TableFactoryService.getInstance().deleteContextTables(this.instanceId, undefined, false);
        }

        return;
    }

    public setSearchCache(cache: SearchCache): void {
        if (!this.searchCache || this.searchCache.id !== cache.id) {
            this.searchCache = SearchCache.create(cache);
            EventService.getInstance().publish(SearchEvent.SEARCH_CACHE_CHANGED, this);
            ContextService.getInstance().setDocumentHistory(true, this, this, null);
        }
    }

    public getIcon(): string | ObjectIcon {
        return 'kix-icon-search';
    }

    public async getDisplayText(): Promise<string> {
        let text = await TranslationService.translate('Translatable#Search');
        if (this.searchCache) {
            let searchName = this.searchCache.name;
            if (!searchName) {
                searchName = await LabelService.getInstance().getObjectName(this.searchCache.objectType, true);
            }
            text = await TranslationService.translate('Translatable#Search: {0}', [searchName]);
        }

        const title = await TranslationService.translate(text);
        return title;
    }

    public async saveCache(id: string, name: string, share?: boolean): Promise<void> {
        if (this.searchCache) {
            const search = SearchCache.create(this.searchCache, !id);
            search.name = name;

            if (id) {
                search.id = id;
            }

            if (!share) {
                delete search.userId;
                delete search.userDisplayText;
            } else {
                const user = await AgentService.getInstance().getCurrentUser();
                search.userId = user?.UserID;
                search.userDisplayText = user?.UserLogin;
            }

            await SearchAPIClient.saveSearch(search, share)
                .catch((error: Error) => BrowserUtil.openErrorOverlay(error.message));

            this.searchCache = search;
            EventService.getInstance().publish(SearchEvent.SAVE_SEARCH_FINISHED, this);
        }
    }

    public async deleteSearch(): Promise<void> {
        if (this.searchCache && this.searchCache.name !== null) {
            const deletedSearchId = this.searchCache.id;
            const deletedSearchObjectType = this.searchCache.objectType;

            const defaultSearchBeforeDelete = await SearchAPIClient.loadDefaultUserSearch(
                deletedSearchObjectType
            ).catch(() => null);

            const deletedSearchWasDefault = defaultSearchBeforeDelete?.id === deletedSearchId;

            await SearchAPIClient.deleteSearch(deletedSearchId);

            if (deletedSearchWasDefault) {
                await SearchAPIClient.deleteUserDefaultSearch(deletedSearchObjectType);
            }

            await SearchService.getInstance().getSearchBookmarks(true);

            EventService.getInstance().publish(SearchEvent.SEARCH_DELETED, this);
        }
    }

    public async setSearchResult(objects: KIXObject[]): Promise<void> {
        this.searchCache.result = objects;
        this.setObjectList(this.searchCache.objectType, objects);
        this.searchDone = true;
    }

    public resetSearch(): void {
        this.searchCache.reset();
        EventService.getInstance().publish(SearchEvent.SEARCH_DELETED, this);
        ContextService.getInstance().setDocumentHistory(true, this, this, null);
    }

    public async setSortOrder(
        type: string, property: string, descending: boolean, reload: boolean = true, limit?: number
    ): Promise<void> {
        super.setSortOrder(type, property, descending, false, limit);
        if (reload) {
            await SearchService.getInstance().searchObjects(
                this.searchCache, undefined, undefined, limit, undefined
            );
        }
    }

    public async reloadObjectList(objectType: KIXObjectType, silent: boolean = false, limit?: number): Promise<void> {
        if (this.searchDone) {
            await SearchService.getInstance().searchObjects(
                this.searchCache, undefined, undefined, limit, undefined
            );
        }
        return;
    }

    public getCollectionId(): string {
        return this.searchCache?.id;
    }
}
