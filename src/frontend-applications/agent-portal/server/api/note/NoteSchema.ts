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
            notes: {
                type: 'object'
            }
        }
    }
};

const loadNotesSchema: FastifySchema = {
    response
};

const bodyJsonSchema = {
    type: 'object',
    properties: {
        contextId: { type: 'string' },
        notes: {
            type: 'object'
        }
    },
    required: ['contextId', 'notes']
};

const responseSave = {
    201: {
        description: 'Notes saved successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const saveNotesSchema: FastifySchema = {
    body: bodyJsonSchema,
    response: responseSave
};

export { loadNotesSchema, saveNotesSchema };