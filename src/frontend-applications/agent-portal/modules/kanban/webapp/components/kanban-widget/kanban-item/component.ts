/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { ComponentState } from './ComponentState';
import { AbstractMarkoComponent } from '../../../../../base-components/webapp/core/AbstractMarkoComponent';
import { RoutingConfiguration } from '../../../../../../model/configuration/RoutingConfiguration';
import { KIXObjectType } from '../../../../../../model/kix/KIXObjectType';
import { ContextMode } from '../../../../../../model/ContextMode';
import { LabelService } from '../../../../../base-components/webapp/core/LabelService';
import { TicketProperty } from '../../../../../ticket/model/TicketProperty';
import { KanbanEvent } from '../../../core/KanbanEvent';
import { KIXObjectLoadingOptions } from '../../../../../../model/KIXObjectLoadingOptions';
import { KIXObjectService } from '../../../../../base-components/webapp/core/KIXObjectService';
import { ObjectIcon } from '../../../../../icon/model/ObjectIcon';
import { ObjectIconLoadingOptions } from '../../../../../../server/model/ObjectIconLoadingOptions';
import { User } from '../../../../../user/model/User';
import { Ticket } from '../../../../../ticket/model/Ticket';
import { KIXObjectProperty } from '../../../../../../model/kix/KIXObjectProperty';
import { AgentPortalService } from '../../../../../agent-portal/webapp/core/AgentPortalService';

class Component extends AbstractMarkoComponent<ComponentState> {

    public onCreate(input: any): void {
        super.onCreate(input, 'kanban-widget/kanban-item');
        this.state = new ComponentState();
    }

    public onInput(input: any): void {
        super.onInput(input);
        this.state.ticket = input.ticket;
        this.state.properties =
            input.kanbanConfig && input.kanbanConfig.cardProperties && Array.isArray(input.kanbanConfig.cardProperties)
                ? this.state.properties = input.kanbanConfig.cardProperties
                : [];
    }

    public async onMount(): Promise<void> {
        await super.onMount();

        this.state.routingConfiguration = new RoutingConfiguration(
            'ticket-details', KIXObjectType.TICKET, ContextMode.DETAILS, null
        );

        this.state.title = this.state.ticket.Title;

        this.state.organisation = await LabelService.getInstance().getDisplayText(
            this.state.ticket, TicketProperty.ORGANISATION_ID
        );

        this.state.ticketNumber = await LabelService.getInstance().getObjectText(
            this.state.ticket, true, false
        );

        const icons = await LabelService.getInstance().getIcons(
            this.state.ticket, TicketProperty.PRIORITY_ID
        );

        this.state.icon = icons && icons.length ? icons[0] : 'kix-icon-unknown';

        super.registerEventSubscriber(this.ticketChanged, [KanbanEvent.TICKET_CHANGED]);

        await this.prepareAvatar();

        this.state.prepared = true;
    }

    public expand(): void {
        this.state.expanded = !this.state.expanded;
    }

    public async ticketChanged(data: any, eventId: string): Promise<void> {
        if (Number(data.ticket?.TicketID) === this.state.ticket.TicketID) {
            this.state.update = true;
            const loadingOptions = new KIXObjectLoadingOptions();
            loadingOptions.includes = [KIXObjectProperty.DYNAMIC_FIELDS];
            const tickets = await KIXObjectService.loadObjects<Ticket>(
                KIXObjectType.TICKET, [this.state.ticket.TicketID], loadingOptions
            ).catch((): Ticket[] => []);

            if (tickets?.length) {
                this.state.ticket = tickets[0];
                await this.prepareAvatar();
                setTimeout(() => this.state.update = false, 20);
            }
        }
    }

    private async prepareAvatar(): Promise<void> {
        const loadingOptions = new KIXObjectLoadingOptions();
        loadingOptions.includes = [KIXObjectType.CONTACT];

        const user = await KIXObjectService.loadObjects<User>(
            KIXObjectType.USER, [this.state.ticket.OwnerID], loadingOptions
        ).catch((): User[] => []);

        const contact = user?.length ? user[0].Contact : null;
        if (contact) {
            const avatars = await KIXObjectService.loadObjects<ObjectIcon>(
                KIXObjectType.OBJECT_ICON, null, null,
                new ObjectIconLoadingOptions(KIXObjectType.CONTACT, contact.ID)
            ).catch((e): ObjectIcon[] => []);

            if (Array.isArray(avatars) && avatars.length) {
                this.state.avatar = avatars[0];
            } else {
                this.state.initials =
                    contact.Firstname.substring(0, 1).toLocaleUpperCase() +
                    contact.Lastname.substring(0, 1).toLocaleUpperCase();
            }

            this.state.contactTooltip = contact.Fullname;

            this.state.userColor = await AgentPortalService.getUserColor(this.state.ticket.OwnerID);
        }
    }


    public onDestroy(): void {
        super.onDestroy();
    }
}

module.exports = Component;
