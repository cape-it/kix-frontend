/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FilterCriteria } from '../../model/FilterCriteria';
import { FilterDataType } from '../../model/FilterDataType';
import { FilterType } from '../../model/FilterType';
import { KIXObjectLoadingOptions } from '../../model/KIXObjectLoadingOptions';
import { SearchOperator } from '../../modules/search/model/SearchOperator';

export class LoadingOptionsValidator {

    static validateLoadingOptions(loadingOptions: KIXObjectLoadingOptions): string[] {
        const result: string[] = [
            this.hasInvalidNumericSearch(loadingOptions?.filter || []),
            this.hasEmptyINSearch(loadingOptions?.filter || [])
        ];
        return result?.filter((r) => r !== null);
    }

    private static hasInvalidNumericSearch(criteria: FilterCriteria[]): string {
        const hasInvalidNumericSearch = (criteria || []).some((c) => {
            let result = false;
            if (c.type === FilterDataType.NUMERIC) {
                if (
                    (c.operator === SearchOperator.IN || c.operator === SearchOperator.NOT_IN)
                    && Array.isArray(c.value)
                ) {
                    result = c.value.some((v) => {
                        return !v?.toString().match(/(<|&lt;)(TR_|NT_)?KIX_.+?(>|&gt;)/g)
                            && v !== 'CURRENT_USER'
                            && (v === '' || isNaN(Number(v)));
                    });
                } else {
                    result = c.type === FilterDataType.NUMERIC
                        && !c.value?.toString().match(/(<|&lt;)(TR_|NT_)?KIX_.+?(>|&gt;)/g)
                        && c.value?.toString() !== 'CURRENT_USER'
                        && (c.value === '' || isNaN(Number(c.value)));
                }
            }
            return result;
        });

        return hasInvalidNumericSearch ? 'Invalid filter: NUMERIC search has non numeric value.' : null;
    }

    private static hasEmptyINSearch(criteria: FilterCriteria[]): string {
        const hasEmptyINSearch = (criteria || []).some(
            (c) => (c.operator === SearchOperator.IN || c.operator === SearchOperator.NOT_IN)
                && c.filterType === FilterType.AND
                && (!Array.isArray(c.value) || !c.value?.length)
        );

        return hasEmptyINSearch ? 'Invalid filter: Empty IN search.' : null;
    }

}