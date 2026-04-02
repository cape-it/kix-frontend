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
import { UserProperty } from '../../../../user/model/UserProperty';
import { Contact } from '../../../model/Contact';
import { ContactProperty } from '../../../model/ContactProperty';

export class ContactRoutingHandler extends ObjectDetailsRoutingHandler {

    public constructor() {
        super(10, KIXObjectType.CONTACT);
    }

    protected async getObjectId(objectId: string | number): Promise<string | number> {
        let contactId: number;

        const mailFilter = [
            ContactProperty.EMAIL, ContactProperty.EMAIL1, ContactProperty.EMAIL2,
            ContactProperty.EMAIL3, ContactProperty.EMAIL4, ContactProperty.EMAIL5
        ].map(
            (p) => new FilterCriteria(
                p, SearchOperator.EQUALS, FilterDataType.STRING, FilterType.OR, objectId
            )
        );

        const loadingOptions = new KIXObjectLoadingOptions([
            ...mailFilter,
            new FilterCriteria(
                UserProperty.USER_LOGIN, SearchOperator.EQUALS, FilterDataType.STRING, FilterType.OR, objectId
            ),
            new FilterCriteria(
                ContactProperty.ID, SearchOperator.EQUALS,
                FilterDataType.NUMERIC, FilterType.OR, Number(objectId) || 0
            )
        ]);
        loadingOptions.searchLimit = 1;

        const contacts = await KIXObjectService.loadObjects<Contact>(KIXObjectType.CONTACT, null, loadingOptions);
        if (contacts?.length === 1) {
            contactId = contacts?.[0].ID;
        }

        return contactId;
    }

}