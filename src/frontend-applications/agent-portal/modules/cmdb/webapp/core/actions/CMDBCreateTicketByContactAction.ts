/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { AbstractAction } from '../../../../base-components/webapp/core/AbstractAction';
import { UIComponentPermission } from '../../../../../model/UIComponentPermission';
import { CRUD } from '../../../../../../../server/model/rest/CRUD';
import { TicketDialogUtil } from '../../../../ticket/webapp/core';
import { ConfigItem } from '../../../model/ConfigItem';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { ConfigItemClassAttributeUtil } from '../ConfigItemClassAttributeUtil';
import { ComponentContent } from '../../../../base-components/webapp/core/ComponentContent';
import { OverlayService } from '../../../../base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../base-components/webapp/core/OverlayType';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';

export class CMDBCreateTicketByContactAction extends AbstractAction<ConfigItem> {

    private values: number[] = [];

    public permissions = [
        new UIComponentPermission('tickets', [CRUD.CREATE])
    ];

    public async initAction(): Promise<void> {
        await super.initAction();
        this.text = 'Translatable#New Ticket (Contact)';
        this.icon = 'kix-icon-new-ticket';
    }

    public async canShow(): Promise<boolean> {
        const currentVersion = this.data.Versions.find( (v) => v.IsLastVersion === true );
        const attributes = await ConfigItemClassAttributeUtil.getPreparedAttributesbyType(
            'Contact', currentVersion?.PreparedData
        ).catch( () => null );

        if ( attributes ) {
            this.values = attributes.filter( (a) => !isNaN(a.Value) ).map( (a) => Number(a.Value) );
            return true;
        }
        return false;
    }

    public canRun(): boolean {
        let canRun = false;
        if ( this.values.length ) {
            canRun = true;
        }
        return canRun;
    }

    public async run(event: any): Promise<void> {
        if (this.canRun()) {

            const properties = [KIXObjectType.CONTACT, 'OrganisationID'];

            if ( this.values.length > 1 ) {
                const content = new ComponentContent('cmdb-ticket-new-selection-overlay',
                    {
                        values: this.values,
                        objectType: KIXObjectType.CONTACT,
                        hint: 'Translatable#Multiple contacts are assigned to the asset. Please select one contact for which the ticket will be created.',
                        placeholder: 'Translatable#Contact',
                        label:'Translatable#Contact',
                        properties: properties
                    }
                );
                OverlayService.getInstance().openOverlay(
                    OverlayType.CONTENT_OVERLAY, 'cmdb-ticket-new-selection', content,
                    'Translatable#Contact selection for new Ticket',
                    'kix-icon-man-bubble', false, null, null, true,
                    true, null, false
                );
            }
            else {
                const contact = await KIXObjectService.loadObjects(
                    KIXObjectType.CONTACT,[this.values[0]]
                ).catch(
                    (e) => {
                        BrowserUtil.openErrorOverlay(e);
                        return null;
                    }
                );
                if ( contact?.length ) {
                    const additionalInformations = await KIXObjectService.prepareParameters(
                        KIXObjectType.CONTACT,contact[0],properties
                    );
                    TicketDialogUtil.createTicket(
                        undefined, undefined, undefined, undefined,
                        additionalInformations
                    );
                }
            }
        }
    }

}