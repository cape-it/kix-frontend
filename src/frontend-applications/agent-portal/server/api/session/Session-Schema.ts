/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const bodyJsonSchema = {
    type: 'object',
    properties: {
        userName: { type: 'string' },
        password: { type: 'string' },
        userType: { type: 'string' },
        negotiateToken: { type: 'string' },
        redirectUrl: { type: 'string' },
        mfaToken: {
            type: 'object',
            nullable: true,
            properties: {
                Type: { type: 'string' },
                Value: { type: 'string' }
            }
        },
        fakeLogin: { type: 'boolean' }
    }
};

const headersJsonSchema = {
    type: 'object',
    properties: {
        'kix-application': { type: 'string' },
        '${kix-application}-clientRequestId': { type: 'string' }
    },
    required: ['kix-application']
};

const response = {
    201: {
        description: 'Successful response',
        type: 'boolean'
    },
    401: {
        description: 'Auth failed.',
        type: 'boolean'
    },
    400: {
        description: 'Some error.',
        type: 'object'
    }
};


const loginSchema: FastifySchema = {
    body: bodyJsonSchema,
    headers: headersJsonSchema,
    response
};

export { loginSchema };
