/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const paramsUserTypeSchema = {
    params: {
        type: 'object',
        properties: {
            userType: { type: 'string' }
        },
        required: ['userType']
    }
};

const responseNotifications = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            notifications: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    }
};

const loadNotificationsSchema: FastifySchema = {
    ...paramsUserTypeSchema,
    response: responseNotifications
};

const loadPreloginNotificationsSchema: FastifySchema = {
    ...paramsUserTypeSchema,
    response: responseNotifications
};

const queryEventKeySchema = {
    querystring: {
        type: 'object',
        properties: {
            eventKey: { type: 'integer' }
        }
    }
};

const responseBackendNotifications = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            eventKey: { type: 'integer' },
            notifications: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    },
    401: {
        description: 'Unauthorized',
        type: 'object'
    }
};

const waitForBackendNotificationsSchema: FastifySchema = {
    ...queryEventKeySchema,
    response: responseBackendNotifications
};

const responsePortalNotifications = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            portalNotification: { type: 'string' },
            event: { type: 'string' }
        }
    },
    401: {
        description: 'Unauthorized',
        type: 'object'
    }
};

const waitForPortalNotificationsSchema: FastifySchema = {
    response: responsePortalNotifications
};

export {
    loadNotificationsSchema,
    loadPreloginNotificationsSchema,
    waitForBackendNotificationsSchema,
    waitForPortalNotificationsSchema
};