/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const responseWebforms = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            webforms: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const loadWebformsSchema: FastifySchema = {
    response: responseWebforms
};

const bodyWebformSchema = {
    body: {
        type: 'object',
        properties: {
            webform: { type: 'object' },
            webformId: { type: 'string' }
        }
    }
};

const responseSave = {
    201: {
        description: 'Webform saved successfully',
        type: 'object',
        properties: {
            id: { type: 'string' }
        }
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const saveWebformSchema: FastifySchema = {
    ...bodyWebformSchema,
    response: responseSave
};

const paramsWebformIdSchema = {
    params: {
        type: 'object',
        properties: {
            webformId: { type: 'string' }
        },
        required: ['webformId']
    }
};

const responseDelete = {
    200: {
        description: 'Webform deleted successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const deleteWebformSchema: FastifySchema = {
    ...paramsWebformIdSchema,
    response: responseDelete
};

export { loadWebformsSchema, saveWebformSchema, deleteWebformSchema };