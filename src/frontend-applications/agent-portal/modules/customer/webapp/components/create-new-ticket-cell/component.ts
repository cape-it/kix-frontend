/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../modules/base-components/webapp/core/AbstractMarkoComponent';
import { Cell } from '../../../../table/model/Cell';
import { Contact } from '../../../model/Contact';
import { ContextService } from '../../../../../modules/base-components/webapp/core/ContextService';
import { NewTicketDialogContext, TicketDialogUtil } from '../../../../ticket/webapp/core';
import { KIXObjectType } from '../../../../../model/kix/KIXObjectType';
import { KIXObject } from '../../../../../model/kix/KIXObject';
import { ConfigItem } from '../../../../cmdb/model/ConfigItem';
import { OrganisationDetailsContext } from '../../core/context/OrganisationDetailsContext';
import { TicketProperty } from '../../../../ticket/model/TicketProperty';
import { TranslationService } from '../../../../translation/webapp/core/TranslationService';

class Component extends AbstractMarkoComponent<ComponentState> {

    private object: KIXObject;
    public onCreate(input: any): void {
        super.onCreate(input);
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        if (input.cell) {
            const cell: Cell = input.cell;
            this.object = cell.getRow().getRowObject().getObject();
            this.update();

        }
    }

    private async update(): Promise<void> {
        const hasContextDescriptor = ContextService.getInstance().hasContextDescriptor(
            NewTicketDialogContext.CONTEXT_ID
        );
        this.state.show = this.object && hasContextDescriptor;
        this.state.title = await TranslationService.translate('Translatable#New Ticket');
    }

    public labelClicked(event: any): void {
        if (event.key && event.key !== 'Enter' && event.key !== ' ') {
            return;
        }

        event.stopPropagation();
        event.preventDefault();

        const additionalInformation = [];

        if (this.object instanceof Contact) {
            additionalInformation.push([KIXObjectType.CONTACT, this.object]);
        }

        if (this.object instanceof ConfigItem) {
            additionalInformation.push([`${KIXObjectType.CONFIG_ITEM}-ID`, [this.object.ConfigItemID]]);
        }

        if (this.context?.contextId === OrganisationDetailsContext.CONTEXT_ID) {
            additionalInformation.push([TicketProperty.ORGANISATION_ID, this.context.getObjectId()]);
        }

        TicketDialogUtil.createTicket(null, null, null, null, additionalInformation);
    }


    public onDestroy(): void {
        super.onDestroy();
    }

    public async onMount(): Promise<void> {
        await super.onMount();
    }
}

module.exports = Component;
