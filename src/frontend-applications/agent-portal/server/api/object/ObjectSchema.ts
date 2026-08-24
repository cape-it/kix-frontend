/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const paramsObjectTypeSchema = {
    params: {
        type: 'object',
        properties: {
            objectType: { type: 'string' }
        },
        required: ['objectType']
    }
};

const paramsObjectIdSchema = {
    params: {
        type: 'object',
        properties: {
            objectType: { type: 'string' },
            objectId: { type: 'string' }
        },
        required: ['objectType', 'objectId']
    }
};

const queryLoadingOptionsSchema = {
    querystring: {
        type: 'object',
        properties: {
            loadingOptions: { type: 'string' },
            objectLoadingOptions: { type: 'string' },
            commit: { type: 'string' }
        }
    }
};

const responseObjects = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            objects: {
                type: 'array',
                items: {
                    type: 'object'
                }
            },
            totalCount: { type: 'integer' }
        }
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const loadObjectsSchema: FastifySchema = {
    ...paramsObjectTypeSchema,
    ...queryLoadingOptionsSchema,
    response: responseObjects
};

const bodyCreateSchema = {
    body: {
        type: 'object',
        properties: {
            parameter: { type: 'object' },
            createOptions: { type: 'object' }
        }
    }
};

const responseCreate = {
    201: {
        description: 'Object created successfully',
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

const createObjectSchema: FastifySchema = {
    ...paramsObjectTypeSchema,
    ...bodyCreateSchema,
    ...queryLoadingOptionsSchema,
    response: responseCreate
};

const bodyUpdateSchema = {
    body: {
        type: 'object',
        properties: {
            parameter: { type: 'object' },
            updateOptions: { type: 'object' }
        }
    }
};

const responseUpdate = {
    200: {
        description: 'Object updated successfully',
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

const updateObjectSchema: FastifySchema = {
    ...paramsObjectIdSchema,
    ...bodyUpdateSchema,
    response: responseUpdate
};

const responseDelete = {
    204: {
        description: 'Object deleted successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const deleteObjectSchema: FastifySchema = {
    ...paramsObjectIdSchema,
    ...queryLoadingOptionsSchema,
    response: responseDelete
};

const responseDisplayValue = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            displayValue: { type: 'string' }
        }
    }
};

const loadDisplayValueSchema: FastifySchema = {
    ...paramsObjectIdSchema,
    response: responseDisplayValue
};

const bodyCommitSchema = {
    body: {
        type: 'object',
        properties: {
            object: { type: 'object' }
        },
        required: ['object']
    }
};

const responseCommit = {
    201: {
        description: 'Object committed successfully',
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

const commitObjectSchema: FastifySchema = {
    ...paramsObjectTypeSchema,
    ...bodyCommitSchema,
    response: responseCommit
};

export {
    loadObjectsSchema,
    createObjectSchema,
    updateObjectSchema,
    deleteObjectSchema,
    loadDisplayValueSchema,
    commitObjectSchema
};