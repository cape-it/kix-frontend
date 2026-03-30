/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { CRUD } from '../../../../../../../server/model/rest/CRUD';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { UIComponentPermission } from '../../../../../model/UIComponentPermission';
import { AbstractAction } from '../../../../base-components/webapp/core/AbstractAction';
import { BrowserUtil } from '../../../../base-components/webapp/core/BrowserUtil';
import { ComponentContent } from '../../../../base-components/webapp/core/ComponentContent';
import { KIXObjectService } from '../../../../base-components/webapp/core/KIXObjectService';
import { OverlayService } from '../../../../base-components/webapp/core/OverlayService';
import { OverlayType } from '../../../../base-components/webapp/core/OverlayType';
import { TicketService, TicketDialogUtil } from '../../../../ticket/webapp/core';
import { ConfigItem } from '../../../model/ConfigItem';
import { ConfigItemClassAttributeUtil } from '../ConfigItemClassAttributeUtil';

export class CMDBCreateTicketByOrgaAction extends AbstractAction<ConfigItem> {

    public hasLink: boolean = true;

    private values: number[] = [];

    public permissions = [
        new UIComponentPermission('tickets', [CRUD.CREATE])
    ];

    public async initAction(): Promise<void> {
        await super.initAction();
        this.text = 'Translatable#New Ticket (Organisation)';
        this.icon = 'kix-icon-new-ticket';
    }

    public async canShow(): Promise<boolean> {
        const config = await TicketService.getTicketModuleConfiguration().catch(() => null);
        if (config?.organisationDeterminesContact) {
            const currentVersion = this.data.Versions.find( (v) => v.IsLastVersion === true );
            const attributes = await ConfigItemClassAttributeUtil.getPreparedAttributesbyType(
                'Organisation', currentVersion?.PreparedData
            ).catch( () => null );

            if ( attributes ) {
                this.values = attributes.filter( (a) => !isNaN(a.Value) ).map( (a) => Number(a.Value) );
                return true;
            }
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

            const properties = ['OrganisationID'];

            if ( this.values.length > 1 ) {
                const content = new ComponentContent('cmdb-ticket-new-selection-overlay',
                    {
                        values: this.values,
                        objectType: KIXObjectType.ORGANISATION,
                        hint: 'Translatable#Multiple organisations are assigned to the asset. Please select one organisation for which the ticket will be created.',
                        placeholder: 'Translatable#Organisation',
                        label:'Translatable#Organisation',
                        properties: properties,
                    }
                );
                OverlayService.getInstance().openOverlay(
                    OverlayType.CONTENT_OVERLAY, 'cmdb-ticket-new-selection', content,
                    'Translatable#Organisation selection for new Ticket',
                    'kix-icon-organisation', false, null, null, true,
                    true, null, false
                );
            }
            else {
                const organisation = await KIXObjectService.loadObjects(
                    KIXObjectType.ORGANISATION,[this.values[0]]
                ).catch(
                    (e) => {
                        BrowserUtil.openErrorOverlay(e);
                        return null;
                    }
                );
                if ( organisation?.length ) {
                    const additionalInformations = await KIXObjectService.prepareParameters(
                        KIXObjectType.ORGANISATION,organisation[0],properties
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