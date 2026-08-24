/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const response = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            formConfigurations: {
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

const loadFormConfigurationsSchema: FastifySchema = {
    response
};

const paramsFormIdSchema = {
    params: {
        type: 'object',
        properties: {
            formId: { type: 'string' }
        },
        required: ['formId']
    }
};

const responseFormId = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            formConfiguration: {
                type: 'object'
            }
        }
    },
    404: {
        description: 'Form not found'
    }
};

const loadFormConfigurationSchema: FastifySchema = {
    ...paramsFormIdSchema,
    response: responseFormId
};

const responseContext = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            formIdsWithContext: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    }
};

const loadFormConfigurationsByContextSchema: FastifySchema = {
    response: responseContext
};

export {
    loadFormConfigurationsSchema,
    loadFormConfigurationSchema,
    loadFormConfigurationsByContextSchema
};