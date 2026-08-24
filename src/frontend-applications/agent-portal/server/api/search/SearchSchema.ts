/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const responseSearch = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            search: {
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

const loadSearchesSchema: FastifySchema = {
    response: responseSearch
};

const loadSharedSearchesSchema: FastifySchema = {
    response: responseSearch
};

const paramsSearchIdSchema = {
    params: {
        type: 'object',
        properties: {
            searchId: { type: 'string' }
        },
        required: ['searchId']
    }
};

const deleteSearchSchema: FastifySchema = {
    ...paramsSearchIdSchema,
    response: {
        200: {
            description: 'Search deleted successfully',
            type: 'object'
        },
        400: {
            description: 'Error response',
            type: 'object'
        }
    }
};

const paramsObjectTypeSchema = {
    params: {
        type: 'object',
        properties: {
            objectType: { type: 'string' }
        },
        required: ['objectType']
    }
};

const loadSearchDefaultSchema: FastifySchema = {
    ...paramsObjectTypeSchema,
    response: responseSearch
};

const bodySearchSchema = {
    body: {
        type: 'object',
        properties: {
            search: { type: 'object' },
            share: { type: 'boolean' }
        },
        required: ['search']
    }
};

const responseSave = {
    201: {
        description: 'Search saved successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const saveSearchSchema: FastifySchema = {
    ...bodySearchSchema,
    response: responseSave
};

const bodyDefaultSchema = {
    body: {
        type: 'object',
        properties: {
            search: { type: 'object' }
        },
        required: ['search']
    }
};

const saveSearchAsDefaultSchema: FastifySchema = {
    ...bodyDefaultSchema,
    response: responseSave
};

const deleteUserSearchDefaultSchema: FastifySchema = {
    ...paramsObjectTypeSchema,
    response: {
        200: {
            description: 'Default search deleted successfully',
            type: 'object'
        },
        400: {
            description: 'Error response',
            type: 'object'
        }
    }
};

export {
    loadSearchesSchema,
    loadSharedSearchesSchema,
    saveSearchSchema,
    deleteSearchSchema,
    loadSearchDefaultSchema,
    saveSearchAsDefaultSchema,
    deleteUserSearchDefaultSchema
};