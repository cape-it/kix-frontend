/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { TableContentProvider } from '../../../../../table/webapp/core/TableContentProvider';
import { Ticket } from '../../../../model/Ticket';
import { KIXObjectLoadingOptions } from '../../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../../../model/kix/KIXObject';
import { Table } from '../../../../../table/model/Table';
import { KIXObjectProperty } from '../../../../../../model/kix/KIXObjectProperty';
import { AdditionalContextInformation } from '../../../../../base-components/webapp/core/AdditionalContextInformation';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';

export class TicketTableContentProvider extends TableContentProvider<Ticket> {

    public constructor(
        table: Table,
        objectIds: number[],
        loadingOptions: KIXObjectLoadingOptions,
        contextId?: string,
        objects?: KIXObject[]
    ) {
        super(KIXObjectType.TICKET, table, objectIds, loadingOptions, contextId, objects);
        this.useBackendSort = true;
        this.useBackendFilter = true;
    }

    protected async prepareLoadingOptions(): Promise<KIXObjectLoadingOptions> {
        const loadingOptions = await super.prepareLoadingOptions();

        if (loadingOptions?.includes?.some((i) => i === KIXObjectProperty.DYNAMIC_FIELDS)) {
            const ignoreDFDisplayValueTypes: [string, string] = [
                'NoDynamicFieldDisplayValues',
                'CheckList,ITSMConfigItemReference,TicketReference'
            ];

            if (loadingOptions?.query) {
                loadingOptions.query.push(ignoreDFDisplayValueTypes);
            } else {
                loadingOptions.query = [ignoreDFDisplayValueTypes];
            }
        }

        return loadingOptions;
    }

    public setDFLoadingOptions(loadingOptions: KIXObjectLoadingOptions): void {
        const hasDFInclude = loadingOptions?.includes?.findIndex((i) => i === KIXObjectProperty.DYNAMIC_FIELDS);
        const dfColumns = this.getDFColumnConfigured();

        if (Array.isArray(dfColumns) && dfColumns?.length) {
            let dfList: string[] = [];
            const query = loadingOptions?.query?.find(
                (q) => q[0] === AdditionalContextInformation.DYNAMIC_FIELD_FILTER
            );
            for (const col of dfColumns) {
                dfList.push(KIXObjectService.getDynamicFieldName(col.property));
            }

            if (query && query[1]) {
                try {
                    const existing = JSON.parse(query[1]);
                    if (Array.isArray(existing)) {
                        dfList.push(...existing);
                    }
                } catch (e) {
                    console.warn('Invalid DynamicFieldFilter query value, reinitializing', e);
                }
                dfList = [...new Set(dfList)];
                query[1] = JSON.stringify(dfList);

            }
            else {
                if (!Array.isArray(loadingOptions?.query)) {
                    loadingOptions.query = [];
                }
                loadingOptions?.query.push(
                    [AdditionalContextInformation.DYNAMIC_FIELD_FILTER, JSON.stringify(dfList)]
                );
            }

            if (hasDFInclude === -1) {
                if (Array.isArray(loadingOptions.includes)) {
                    loadingOptions.includes.push(KIXObjectProperty.DYNAMIC_FIELDS);
                } else {
                    loadingOptions.includes = [KIXObjectProperty.DYNAMIC_FIELDS];
                }
            }
        }
        else if (hasDFInclude !== -1) {
            loadingOptions.includes.splice(hasDFInclude, 1);
        }
    }

}
