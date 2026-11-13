/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { Context } from '../../../../model/Context';
import { FilterCriteria } from '../../../../model/FilterCriteria';
import { FilterDataType } from '../../../../model/FilterDataType';
import { FilterType } from '../../../../model/FilterType';
import { IdService } from '../../../../model/IdService';
import { KIXObject } from '../../../../model/kix/KIXObject';
import { KIXObjectProperty } from '../../../../model/kix/KIXObjectProperty';
import { KIXObjectType } from '../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../model/KIXObjectLoadingOptions';
import { KIXObjectSpecificLoadingOptions } from '../../../../model/KIXObjectSpecificLoadingOptions';
import { SortOrder } from '../../../../model/SortOrder';
import { ContextEvents } from '../../../base-components/webapp/core/ContextEvents';
import { ContextService } from '../../../base-components/webapp/core/ContextService';
import { EventService } from '../../../base-components/webapp/core/EventService';
import { IEventSubscriber } from '../../../base-components/webapp/core/IEventSubscriber';
import { KIXObjectService } from '../../../base-components/webapp/core/KIXObjectService';
import { PlaceholderService } from '../../../base-components/webapp/core/PlaceholderService';
import { SearchOperator } from '../../../search/model/SearchOperator';
import { SearchService } from '../../../search/webapp/core/SearchService';
import { ITableContentProvider } from '../../model/ITableContentProvider';
import { RowObject } from '../../model/RowObject';
import { Table } from '../../model/Table';
import { TableValue } from '../../model/TableValue';
import { TableFactoryService } from './factory/TableFactoryService';
import { CollectionManager } from '../../../../api-client/object/CollectionManager';
import { IColumnConfiguration } from '../../../../model/configuration/IColumnConfiguration';

export class TableContentProvider<T = any> implements ITableContentProvider<T> {

    protected initialized: boolean = false;

    protected context: Context;
    protected subscriber: IEventSubscriber;

    protected useCache: boolean = true;

    public usePaging: boolean = true;

    protected useBackendSort: boolean = false;
    protected useBackendFilter: boolean = false;

    protected currentPageIndex: number = 1;

    protected reloadInProgress: boolean = false;

    protected id: string = IdService.generateDateBasedId('TableContentProvider');

    public totalCount: number;
    public currentLimit: number;
    public currentLoadLimit: number;

    private sort: [string, boolean];
    private filter: string;

    public useSourceObjectForLoadingOptions = false;

    public constructor(
        protected objectType: KIXObjectType | string,
        protected table: Table,
        protected objectIds: Array<number | string>,
        protected loadingOptions: KIXObjectLoadingOptions,
        protected contextInstanceId?: string,
        protected objects?: KIXObject[],
        protected specificLoadingOptions?: KIXObjectSpecificLoadingOptions
    ) {
        if (this.contextInstanceId) {
            this.context = ContextService.getInstance().getContext(contextInstanceId);
        }
        else {
            this.context = ContextService.getInstance().getActiveContext();
        }
    }

    public async initialize(): Promise<void> {
        if (!this.initialized) {

            if (this.table.isContextDependent()) {

                this.context?.registerListener(this.table.getTableId() + '-content-provider', {
                    sidebarLeftToggled: (): void => { return; },
                    filteredObjectListChanged: (): void => { return; },
                    objectChanged: this.objectChanged.bind(this),
                    objectListChanged: this.objectListChanged.bind(this),
                    sidebarRightToggled: (): void => { return; },
                    scrollInformationChanged: () => { return; },
                    additionalInformationChanged: (): void => { return; }
                });

                this.subscriber = {
                    eventSubscriberId: IdService.generateDateBasedId('TableContentProvider'),
                    eventPublished: function (context: Context): void {
                        this.currentPageIndex = 1;
                    }.bind(this)
                };
                EventService.getInstance().subscribe(ContextEvents.CONTEXT_PARAMETER_CHANGED, this.subscriber);
            }
            this.initialized = true;
        }
    }

    public async destroy(): Promise<void> {
        if (this.table.isContextDependent()) {
            this.context?.unregisterListener(this.table.getTableId() + '-content-provider');

            if (this.subscriber) {
                EventService.getInstance().unsubscribe(ContextEvents.CONTEXT_PARAMETER_CHANGED, this.subscriber);
            }
        }
    }

    private objectChanged(id: number | string, object: KIXObject, objectType: KIXObjectType | string): void {
        if (objectType === this.getContextObjectType()) {
            this.table.reload(true).then(() => null);
        }

    }

    private objectListChanged(objectType: KIXObjectType | string): void {
        if (objectType === this.getContextObjectType()) {
            // set sort in table if needed
            if (this.table.isContextDependent() && this.isBackendSortSupported()) {
                const sort = this.context?.getSort(this.objectType);
                if (sort?.length) {
                    this.table.setSort(sort[0], sort[1] ? SortOrder.DOWN : SortOrder.UP);
                }
            }
            this.table.reload(true).then(() => null);
        }
    }

    protected getContextObjectType(): KIXObjectType | string {
        return this.objectType;
    }

    public getObjectType(): KIXObjectType | string {
        return this.objectType;
    }

    public async loadMore(): Promise<void> {
        this.currentPageIndex++;
        if (this.table.isContextDependent() && !this.objectIds) {
            const pageSize = await this.context?.getPageSize(this.objectType) || this.loadingOptions?.limit || 20;
            const currentLimit = this.currentPageIndex * pageSize;

            await this.context?.reloadObjectList(this.objectType, undefined, currentLimit);
        }
        await this.table.reload();
    }

    // eslint-disable-next-line max-lines-per-function
    public async loadData(): Promise<Array<RowObject<T>>> {
        let objects = [];

        const pageSize = await this.getPageSize();
        this.currentLoadLimit = this.usePaging && pageSize
            ? this.currentPageIndex * pageSize
            : null;

        if (this.objects) {
            objects = this.objects;
        } else if (this.table.getTableConfiguration().searchId) {
            const additionalFilter = this.filter ? JSON.parse(this.filter) : undefined;
            objects = await SearchService.getInstance().executeSearchCache(
                this.table.getTableConfiguration().searchId, undefined, undefined, undefined, undefined,
                undefined, this.currentLoadLimit, this.loadingOptions?.searchLimit, this.sort, additionalFilter
            ).catch(() => []);
            this.totalCount = CollectionManager.getInstance().getCollectionsCount(
                this.table.getTableConfiguration().searchId
            );
            this.currentLimit = CollectionManager.getInstance().getCollectionsLimit(
                this.table.getTableConfiguration().searchId
            );
        } else if (this.table.isContextDependent() && !this.objectIds) {
            objects = await this.context.getObjectList(this.objectType, this.currentLoadLimit);
            const collectionId = this.context?.getCollectionId() || this.contextInstanceId + this.objectType;
            this.totalCount = CollectionManager.getInstance().getCollectionsCount(
                collectionId
            );
            this.currentLimit = CollectionManager.getInstance().getCollectionsLimit(
                collectionId
            );
        } else if (!this.objectIds || (this.objectIds && this.objectIds.length > 0)) {
            const forceIds = (this.objectIds && this.objectIds.length > 0) ? true : false;
            const loadingOptions = await this.prepareLoadingOptions();

            if (this.usePaging) {
                loadingOptions.limit = this.currentLoadLimit;
            }

            objects = await KIXObjectService.loadObjects<KIXObject>(
                this.objectType, !this.useBackendSort ? this.objectIds : null,
                loadingOptions, this.specificLoadingOptions,
                forceIds, this.useCache, undefined, this.id
            ).catch(() => []);

            if (this.objectIds) {
                CollectionManager.getInstance().handleResult(
                    this.id, this.currentLimit, this.currentLimit, this.objectIds.length
                );
            }

            if (this.currentLoadLimit) {
                this.totalCount = CollectionManager.getInstance().getCollectionsCount(this.id);
                this.currentLimit = this.currentLoadLimit;
            }
        }

        if (!objects) {
            objects = [];
        }

        return await this.getRowObjects(objects);
    }

    protected async getPageSize(): Promise<number> {
        if (typeof this.loadingOptions?.limit !== 'undefined' && this.loadingOptions?.limit !== null) {
            return this.loadingOptions?.limit;
        } else if (this.isBackendSortSupported()) {
            if (this.table.isContextDependent()) {
                return await this.context?.getPageSize(this.objectType);
            }
            return 20;
        }
        return;
    }

    public async getRowObjects(objects: T[]): Promise<RowObject<T>[]> {
        const rowObjectPromises: Array<Promise<RowObject<T>>> = [];
        const rowObjects: Array<RowObject<T>> = [];
        if (Array.isArray(objects)) {
            for (const o of objects) {

                if (this.reloadInProgress) {
                    const row = this.table.getRowByObjectId((o as any).ObjectId);
                    if (row) {
                        rowObjects.push(row.getRowObject());
                        continue;
                    }
                }

                rowObjectPromises.push(new Promise<RowObject<T>>(async (resolve, reject) => {
                    const values: TableValue[] = [];

                    const columns = this.table.getColumns().map((c) => c.getColumnConfiguration());
                    for (const column of columns) {

                        let tableValue: TableValue;
                        if (
                            column.property === KIXObjectProperty.OBJECT_TAGS && o[KIXObjectProperty.OBJECT_TYPE]
                            && o[KIXObjectProperty.OBJECT_ID]
                        ) {
                            const tags = await KIXObjectService.loadObjectTags(
                                o[KIXObjectProperty.OBJECT_TYPE], o[KIXObjectProperty.OBJECT_ID]
                            );
                            tableValue = new TableValue(column.property, tags, tags.join(','), null, null, null, tags);
                        } else {
                            tableValue = new TableValue(column.property, o[column.property], null, null, null);

                        }
                        values.push(tableValue);
                    }
                    await this.prepareSpecificValues(values, o);
                    const rowObject = new RowObject<T>(values, o);

                    if (this.hasChildRows(rowObject)) {
                        await this.addChildRows(rowObject);
                    }

                    resolve(rowObject);
                }));
            }
        }

        const loadedRowObjects = await Promise.all(rowObjectPromises);
        rowObjects.push(...loadedRowObjects);

        return rowObjects;
    }

    protected async prepareSpecificValues(values: TableValue[], object: T): Promise<void> {
        return;
    }

    protected hasChildRows(rowObject: RowObject): boolean {
        return false;
    }

    protected async addChildRows(rowObject: RowObject): Promise<void> {
        return;
    }

    // eslint-disable-next-line max-lines-per-function
    protected async prepareLoadingOptions(): Promise<KIXObjectLoadingOptions> {
        const sortOrder = this.sort?.length ?
            await KIXObjectService.getSortOrder(this.sort[0], this.sort[1], this.objectType) :
            this.loadingOptions?.sortOrder;
        const loadingOptions = new KIXObjectLoadingOptions(
            [],
            sortOrder,
            this.loadingOptions?.limit,
            this.loadingOptions?.includes,
            this.loadingOptions?.expands,
            this.loadingOptions?.query,
            this.loadingOptions?.cacheType,
            this.loadingOptions?.searchLimit
        );

        if (this.useBackendSort && this.objectIds?.length) {
            let ids = this.objectIds;
            if (this.currentLimit) {
                ids = this.objectIds.splice(0, this.currentLimit);
            }

            loadingOptions.filter.push(
                new FilterCriteria('ID', SearchOperator.IN, FilterDataType.NUMERIC, FilterType.AND, ids as any)
            );
        }

        if (this.useBackendFilter && this.filter) {
            loadingOptions.filter.push(...JSON.parse(this.filter));
        }

        const contextObject = await this.context?.getObject(
            this.useSourceObjectForLoadingOptions ? 'SOURCE_OBJECT' : undefined
        );
        if (this.loadingOptions && Array.isArray(this.loadingOptions.filter)) {
            for (const criterion of this.loadingOptions.filter) {
                if (typeof criterion.value === 'string') {
                    const value = await PlaceholderService.getInstance().replacePlaceholders(
                        criterion.value, contextObject
                    );
                    const preparedCriterion = new FilterCriteria(
                        criterion.property, criterion.operator, criterion.type, criterion.filterType, value
                    );
                    loadingOptions.filter.push(preparedCriterion);
                } else if (Array.isArray(criterion.value)) {
                    const values = [];
                    for (const value of criterion.value) {
                        if (typeof value === 'string') {
                            const replacedValue = await PlaceholderService.getInstance().replacePlaceholders(
                                value, contextObject
                            );
                            values.push(replacedValue);
                        } else {
                            values.push(value);
                        }
                    }
                    const preparedCriterion = new FilterCriteria(
                        criterion.property, criterion.operator, criterion.type, criterion.filterType, values
                    );
                    loadingOptions.filter.push(preparedCriterion);
                } else {
                    loadingOptions.filter.push(criterion);
                }
            }
        }

        if (Array.isArray(loadingOptions.query)) {
            const preparedQuery: Array<[string, string]> = [];
            for (const q of loadingOptions.query) {
                const newQuery: [string, string] = [q[0], ''];
                newQuery[1] = await PlaceholderService.getInstance().replacePlaceholders(q[1], contextObject);
                preparedQuery.push(newQuery);
            }
            loadingOptions.query = preparedQuery;
        }

        this.setDFLoadingOptions(loadingOptions);

        await TableFactoryService.getInstance().prepareTableLoadingOptions(loadingOptions, this.table);
        return loadingOptions;
    }

    public setDFLoadingOptions(loadingOptions: KIXObjectLoadingOptions): void {
        const hasDFInclude = loadingOptions?.includes?.some((i) => i === KIXObjectProperty.DYNAMIC_FIELDS);
        if (!hasDFInclude && this.hasDFConfigured(loadingOptions)) {
            if (Array.isArray(loadingOptions.includes)) {
                loadingOptions.includes.push(KIXObjectProperty.DYNAMIC_FIELDS);
            } else {
                loadingOptions.includes = [KIXObjectProperty.DYNAMIC_FIELDS];
            }
        }
    }

    protected getDFColumnConfigured(): string[] {
        const tableColumns = this.table?.getTableConfiguration()?.tableColumns || [];
        return tableColumns?.filter(
            (tc) => !!KIXObjectService.getDynamicFieldName(tc.property)
        )?.map((c) => KIXObjectService.getDynamicFieldName(c.property)) ?? [];
    }

    protected getDFFilterConfigured(loadingOptions: KIXObjectLoadingOptions): string[] {
        return loadingOptions?.filter?.filter(
            (fc) => !!KIXObjectService.getDynamicFieldName(fc.property)
        )?.map((fc) => KIXObjectService.getDynamicFieldName(fc.property)) ?? [];
    }

    private hasDFConfigured(loadingOptions: KIXObjectLoadingOptions): boolean {
        const colDFs = this.getDFColumnConfigured();
        const filterDFs = this.getDFFilterConfigured(loadingOptions);
        return (Array.isArray(colDFs) && colDFs.length > 0) || (Array.isArray(filterDFs) && filterDFs.length > 0);
    }

    public async setSort(property: string, direction: SortOrder, reload: boolean = true): Promise<void> {
        if (await this.isBackendSortSupportedForProperty(property)) {
            const descending = Boolean(direction === SortOrder.DOWN);
            if (!this.sort?.length || this.sort[0] !== property || this.sort[1] !== descending) {
                this.sort = [property, descending];

                if (this.table.isContextDependent()) {
                    this.context?.setSortOrder(
                        this.objectType, property, descending, reload, this.currentLoadLimit
                    );
                } else if (reload) {
                    await this.table.reload();
                }
            }
        } else {
            // eslint-disable-next-line no-console
            console.warn(`Sort with property "${property}" is not supported.`);
        }
    }

    public isBackendSortSupported(): boolean {
        let supportsBackendSort = this.useBackendSort;
        if (supportsBackendSort && this.table.isContextDependent()) {
            supportsBackendSort = this.context?.supportsBackendSort(this.objectType);
        }
        return supportsBackendSort;
    }

    public async isBackendSortSupportedForProperty(
        property: string, dep?: string, objectType = this.objectType
    ): Promise<boolean> {
        if (this.isBackendSortSupported()) {
            return await KIXObjectService.isBackendSortSupportedForProperty(objectType, property, dep) || false;
        }
        return false;
    }

    public async setFilter(criteria: FilterCriteria[], reload: boolean = true): Promise<void> {
        if (await this.isBackendFilterSupported()) {
            let criteriaString: string = '';
            if (criteria) {
                try {
                    criteriaString = JSON.stringify(criteria);
                } catch {
                    console.warn('invalid criteria: ', criteria);
                    criteriaString = '';
                }
            }
            if (!this.filter || this.filter !== criteriaString) {
                this.filter = criteriaString;

                if (this.table.isContextDependent()) {
                    this.context?.setFilterCriteria(
                        this.objectType, criteria, reload, this.currentLoadLimit
                    );
                } else if (reload) {
                    await this.table.reload();
                }
            }
        }
    }

    public isBackendFilterSupported(): boolean {
        let supportsBackendFilter = this.useBackendSort;
        if (supportsBackendFilter && this.table.isContextDependent()) {
            supportsBackendFilter = this.context?.supportsBackendFilter(this.objectType);
        }
        return supportsBackendFilter;
    }

    public async isBackendFilterSupportedForProperty(
        property: string, dep?: string, objectType = this.objectType
    ): Promise<boolean> {
        if (this.isBackendFilterSupported()) {
            if (this.context) {
                return this.context?.supportsBackendFilterForProperty(objectType, property, dep);
            } else {
                return KIXObjectService.isBackendFilterSupportedForProperty(objectType, property, dep) || false;
            }
        }
        return false;
    }
}
