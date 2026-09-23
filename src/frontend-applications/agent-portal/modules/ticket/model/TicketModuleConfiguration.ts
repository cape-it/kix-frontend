/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import {
    IConfiguration
}

    from '../../../model/configuration/IConfiguration';

import {
    TicketRouteConfiguration
}

    from './TicketRouteConfiguration';

export class TicketModuleConfiguration implements IConfiguration {

    public static CONFIGURATION_ID = 'ticket-module-configuration';

    public application: string = 'agent-portal';

    public constructor(public id: string = TicketModuleConfiguration.CONFIGURATION_ID,
        public name: string = 'Ticket Module Configuration',
        public type: string = 'Ticket Module',
        public valid: boolean = true,
        public roleIds: number[] = [],
        public addQueueSignature: QueueSignatureConfiguration = new QueueSignatureConfiguration(),
        public ticketColors = new TicketColorConfiguration(),
        public ticketRouteConfiguration = new TicketRouteConfiguration(),
        public organisationDeterminesContact: boolean = false) { }
}


export class TicketColorConfiguration {

    public constructor(public stateTypes: any = {
        open: null,
        new: null,
        closed: 'color:rgb(var(--ticket-closed-color));',
        'pending reminder': null,
        'pending reminder reached': null,
        'pending auto': null,
        'pending auto reached': null,
        removed: 'color:rgb(var(--ticket-removed-color))',
        merged: 'color:rgb(var(--ticket-merged-color))'
    }

        ,
        public states: any = {}

        ,
        public flags: any = {
            unseen: 'font-weight:bold;'
        }

    ) { }
}

export class QueueSignatureConfiguration {

    public constructor(public addQueueSignature: boolean = true,
        public newTicketOnly: boolean = false) { }

}