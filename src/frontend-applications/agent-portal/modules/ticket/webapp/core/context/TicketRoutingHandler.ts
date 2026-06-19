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
import { Ticket } from '../../../model/Ticket';
import { TicketProperty } from '../../../model/TicketProperty';

export class TicketRoutingHandler extends ObjectDetailsRoutingHandler {

    public constructor() {
        super(10, KIXObjectType.TICKET);
    }

    public async getObjectId(objectId: string | number, urlParams: URLSearchParams): Promise<string | number> {
        if (!objectId) {
            return;
        }

        let ticketId: number;

        let filter;
        if (Number(urlParams?.get('asId')) === 1) {
            filter = [
                new FilterCriteria(
                    TicketProperty.TICKET_ID, SearchOperator.EQUALS, FilterDataType.NUMERIC,
                    FilterType.OR, Number(objectId) || 0
                )
            ];
        }
        else if (Number(urlParams?.get('asNumber')) === 1) {
            filter = [
                new FilterCriteria(
                    TicketProperty.TICKET_NUMBER, SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.OR, objectId
                )
            ];
        }
        else {
            filter = [
                new FilterCriteria(
                    TicketProperty.TICKET_NUMBER, SearchOperator.EQUALS,
                    FilterDataType.STRING, FilterType.OR, objectId
                ),
                new FilterCriteria(
                    TicketProperty.TICKET_ID, SearchOperator.EQUALS, FilterDataType.NUMERIC,
                    FilterType.OR, Number(objectId) || 0
                )
            ];
        }

        const loadingOptions = new KIXObjectLoadingOptions(filter);
        loadingOptions.searchLimit = 2;

        const tickets = await KIXObjectService.loadObjects<Ticket>(KIXObjectType.TICKET, null, loadingOptions);

        if (tickets?.length === 1) {
            ticketId = tickets?.[0].TicketID;
        } else if (tickets?.length > 1) {
            ticketId = tickets.find((t) => Number(t.TicketID) === Number(objectId))?.TicketID;
        }

        return ticketId;
    }

}