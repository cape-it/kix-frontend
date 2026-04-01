import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { FilterDataType } from '../../../../../model/FilterDataType';
import { FilterType } from '../../../../../model/FilterType';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { ObjectDetailsRoutingHandler } from '../../../../base-components/webapp/core/ObjectDetailsRoutingHandler';
import { SearchOperator } from '../../../../search/model/SearchOperator';
import { Organisation } from '../../../model/Organisation';
import { OrganisationProperty } from '../../../model/OrganisationProperty';

export class OrganisationRoutingHandler extends ObjectDetailsRoutingHandler {

    public constructor() {
        super(10, KIXObjectType.ORGANISATION);
    }

    protected async getObjectId(objectId: string | number): Promise<string | number> {
        let organisationId: number;

        const loadingOptions = new KIXObjectLoadingOptions([
            new FilterCriteria(
                OrganisationProperty.NUMBER, SearchOperator.EQUALS, FilterDataType.STRING, FilterType.OR, objectId
            ),
            new FilterCriteria(
                OrganisationProperty.ID, SearchOperator.EQUALS,
                FilterDataType.NUMERIC, FilterType.OR, Number(objectId) || 0
            )
        ]);
        loadingOptions.searchLimit = 1;

        const organisations = await KIXObjectService.loadObjects<Organisation>(
            KIXObjectType.ORGANISATION, null, loadingOptions
        );
        if (organisations?.length === 1) {
            organisationId = organisations?.[0].ID;
        }

        return organisationId;
    }

}