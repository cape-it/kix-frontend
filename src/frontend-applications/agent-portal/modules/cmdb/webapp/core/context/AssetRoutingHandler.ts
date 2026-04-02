/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { FilterDataType } from '../../../../../model/FilterDataType';
import { FilterType } from '../../../../../model/FilterType';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { ObjectDetailsRoutingHandler } from '../../../../base-components/webapp/core/ObjectDetailsRoutingHandler';
import { SearchOperator } from '../../../../search/model/SearchOperator';
import { ConfigItem } from '../../../model/ConfigItem';
import { ConfigItemProperty } from '../../../model/ConfigItemProperty';

export class AssetRoutingHandler extends ObjectDetailsRoutingHandler {

    public constructor() {
        super(10, KIXObjectType.CONFIG_ITEM);
    }

    protected async getObjectId(objectId: string | number): Promise<string | number> {
        let assetId: number;

        const loadingOptions = new KIXObjectLoadingOptions([
            new FilterCriteria(
                ConfigItemProperty.NUMBER, SearchOperator.EQUALS, FilterDataType.STRING, FilterType.OR, objectId
            ),
            new FilterCriteria(
                ConfigItemProperty.CONFIG_ITEM_ID, SearchOperator.EQUALS,
                FilterDataType.NUMERIC, FilterType.OR, Number(objectId) || 0
            )
        ]);
        loadingOptions.searchLimit = 1;

        const assets = await KIXObjectService.loadObjects<ConfigItem>(KIXObjectType.CONFIG_ITEM, null, loadingOptions);
        if (assets?.length === 1) {
            assetId = assets?.[0].ConfigItemID;
        }

        return assetId;
    }

}