/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const queryMFASchema = {
    querystring: {
        type: 'object',
        properties: {
            login: { type: 'string' },
            userType: { type: 'string' },
            mfaConfig: { type: 'string' }
        },
        required: ['login', 'userType', 'mfaConfig']
    }
};

const responseMFA = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            mfaEnabled: { type: 'boolean' }
        }
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const checkForMFASchema: FastifySchema = {
    ...queryMFASchema,
    response: responseMFA
};

const responseConfigs = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            configs: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    }
};

const loadMFAConfigsSchema: FastifySchema = {
    response: responseConfigs
};

export { checkForMFASchema, loadMFAConfigsSchema };