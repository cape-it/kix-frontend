import { FilterCriteria } from '../../../../../model/FilterCriteria';
import { FilterDataType } from '../../../../../model/FilterDataType';
import { FilterType } from '../../../../../model/FilterType';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObjectLoadingOptions } from '../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { ObjectDetailsRoutingHandler } from '../../../../base-components/webapp/core/ObjectDetailsRoutingHandler';
import { SearchOperator } from '../../../../search/model/SearchOperator';
import { FAQArticle } from '../../../model/FAQArticle';
import { FAQArticleProperty } from '../../../model/FAQArticleProperty';

export class FAQArticleRoutingHandler extends ObjectDetailsRoutingHandler {

    public constructor() {
        super(10, KIXObjectType.FAQ_ARTICLE);
    }

    protected async getObjectId(objectId: string | number): Promise<string | number> {
        let faqArticleId: number;

        const loadingOptions = new KIXObjectLoadingOptions([
            new FilterCriteria(
                FAQArticleProperty.NUMBER, SearchOperator.EQUALS, FilterDataType.STRING, FilterType.OR, objectId
            ),
            new FilterCriteria(
                FAQArticleProperty.ID, SearchOperator.EQUALS,
                FilterDataType.NUMERIC, FilterType.OR, Number(objectId) || 0
            )
        ]);
        loadingOptions.searchLimit = 1;

        const faqArticles = await KIXObjectService.loadObjects<FAQArticle>(
            KIXObjectType.FAQ_ARTICLE, null, loadingOptions
        );
        if (faqArticles?.length === 1) {
            faqArticleId = faqArticles?.[0].ID;
        }

        return faqArticleId;
    }

}