/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FilterDataType } from "../../../frontend-applications/agent-portal/model/FilterDataType";
import { FilterType } from "../../../frontend-applications/agent-portal/model/FilterType";
import { SearchCache } from "../../../frontend-applications/agent-portal/modules/search/model/SearchCache";

export class SearchTestData {

    public static readonly SUBSTITUTE_SEARCH: SearchCache = SearchCache.create({
        "id": "SearchCache1756792928452",
        "contextId": null,
        "objectType": "Ticket",
        "criteria": [
            {
                "property": "TicketOutOfOfficeSubstitute",
                "operator": "IN",
                "type": FilterDataType.NUMERIC,
                "filterType": FilterType.AND,
                "value": ["CURRENT_USER"]
            }
        ],
        "result": [],
        "fulltextValue": null,
        "primaryValue": null,
        "name": "Ticket Substitute",
        "limit": null,
        "sortAttribute": null,
        "sortDescending": null,
        "userId": 1,
        "userDisplayText": "System",
        "originalCriteria":
            [
                {
                    "property": "TicketOutOfOfficeSubstitute",
                    "operator": "IN",
                    "type": FilterDataType.NUMERIC,
                    "filterType": FilterType.AND,
                    "value": ["CURRENT_USER"]
                }
            ],
        "originalFulltextValue": null,
        "originalPrimaryValue": null,
        "originalLimit": null,
        "originalSortAttribute": null,
        "originalSortDescending": null
    } as any, true);

}