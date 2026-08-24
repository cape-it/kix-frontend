/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const responsePreferences = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            preferences: {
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

const getPreferencesSchema: FastifySchema = {
    response: responsePreferences
};

const bodyParameterSchema = {
    body: {
        type: 'object',
        properties: {
            parameter: {
                type: 'array',
                items: {
                    type: 'array'
                }
            }
        }
    }
};

const responseUpdate = {
    200: {
        description: 'Preferences updated successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const setPreferencesSchema: FastifySchema = {
    ...bodyParameterSchema,
    response: responseUpdate
};

const bodyMarkSeenSchema = {
    body: {
        type: 'object',
        properties: {
            objectType: { type: 'string' },
            objectIds: {
                type: 'array',
                items: {
                    type: 'string'
                }
            }
        },
        required: ['objectType', 'objectIds']
    }
};

const markObjectAsSeenSchema: FastifySchema = {
    ...bodyMarkSeenSchema,
    response: responseUpdate
};

export { getPreferencesSchema, setPreferencesSchema, markObjectAsSeenSchema };