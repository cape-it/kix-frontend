/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const paramsTicketArticleSchema = {
    params: {
        type: 'object',
        properties: {
            ticketId: { type: 'string' },
            articleId: { type: 'string' },
            attachmentIds: { type: 'string' }
        },
        required: ['ticketId', 'articleId']
    }
};

const queryAttachmentSchema = {
    querystring: {
        type: 'object',
        properties: {
            asDownload: { type: 'boolean' }
        }
    }
};

const responseAttachments = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            attachments: {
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

const loadArticleAttachmentsSchema: FastifySchema = {
    ...paramsTicketArticleSchema,
    ...queryAttachmentSchema,
    response: responseAttachments
};

const responseZip = {
    200: {
        description: 'Successful response',
        type: 'object',
        properties: {
            attachment: {
                type: 'object'
            }
        }
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const loadArticleZipAttachmentSchema: FastifySchema = {
    ...paramsTicketArticleSchema,
    response: responseZip
};

const responseSeen = {
    200: {
        description: 'Seen flag set successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const setArticleSeenFlagSchema: FastifySchema = {
    ...paramsTicketArticleSchema,
    response: responseSeen
};

export {
    loadArticleAttachmentsSchema,
    loadArticleZipAttachmentSchema,
    setArticleSeenFlagSchema
};