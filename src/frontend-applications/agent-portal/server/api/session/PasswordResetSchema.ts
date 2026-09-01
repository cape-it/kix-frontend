/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

const bodyPasswordResetSchema = {
    body: {
        type: 'object',
        properties: {
            UserLogin: { type: 'string' },
            UserType: { type: 'string' }
        },
        required: ['UserLogin', 'UserType']
    }
};

const responsePasswordReset = {
    200: {
        description: 'Password reset request created successfully',
        type: 'object'
    },
    400: {
        description: 'Error response',
        type: 'object'
    }
};

const resetPasswordSchema: FastifySchema = {
    ...bodyPasswordResetSchema,
    response: responsePasswordReset
};

export { resetPasswordSchema };