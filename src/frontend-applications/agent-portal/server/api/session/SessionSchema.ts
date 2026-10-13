/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import { FastifySchema } from 'fastify';

// ============================================================================
// Shared Headers
// ============================================================================

const headersJsonSchema: FastifySchema['headers'] = {
    type: 'object',
    properties: {
        'kix-application': { type: 'string' },
        '${kix-application}-clientRequestId': { type: 'string' }
    },
    required: ['kix-application']
};

// ============================================================================
// POST /session - Login
// ============================================================================

const loginBodyJsonSchema: FastifySchema['body'] = {
    type: 'object',
    properties: {
        userName: { type: 'string' },
        password: { type: 'string' },
        userType: { type: 'string' },
        negotiateToken: { type: 'string' },
        redirectUrl: { type: 'string' },
        mfaToken: {
            anyOf: [
                {
                    type: 'object',
                    properties: {
                        Type: { type: 'string' },
                        Value: { type: 'string' }
                    }
                },
                { type: 'null' }
            ]
        },
        fakeLogin: { type: 'boolean' }
    },
    required: ['userName', 'password']
};

const loginResponse: FastifySchema['response'] = {
    201: {
        description: 'Login successful',
        type: 'object',
        properties: {
            redirectUrl: { type: 'string' }
        }
    },
    401: {
        description: 'Authentication failed',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    },
    400: {
        description: 'Bad request',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    }
};

const loginSchema: FastifySchema = {
    body: loginBodyJsonSchema,
    headers: headersJsonSchema,
    response: loginResponse
};

// ============================================================================
// DELETE /session - Logout
// ============================================================================

const logoutResponse: FastifySchema['response'] = {
    204: {
        description: 'Session terminated successfully',
        type: 'object'
    }
};

const logoutSchema: FastifySchema = {
    response: logoutResponse
};

// ============================================================================
// GET /session/validatetoken - Validate Token
// ============================================================================

const validateTokenResponse: FastifySchema['response'] = {
    200: {
        description: 'Token is valid',
        type: 'object'
    },
    403: {
        description: 'Token is invalid or expired',
        type: 'object'
    }
};

const validateTokenSchema: FastifySchema = {
    response: validateTokenResponse
};

// ============================================================================
// GET /session/permissioncheck - Check Permissions
// ============================================================================

const permissionCheckQuerystring: FastifySchema['querystring'] = {
    type: 'object',
    properties: {
        permissions: { type: 'string' },
        object: { type: 'string' }
    },
    required: ['permissions']
};

const permissionCheckResponse: FastifySchema['response'] = {
    200: {
        description: 'Permission check successful',
        type: 'object',
        properties: {
            allowed: { type: 'boolean' }
        }
    },
    403: {
        description: 'Permission denied',
        type: 'object'
    }
};

const permissionCheckSchema: FastifySchema = {
    querystring: permissionCheckQuerystring,
    response: permissionCheckResponse
};

// ============================================================================
// GET /session/user - Get Current User
// ============================================================================

const getCurrentUserResponse: FastifySchema['response'] = {
    200: {
        description: 'Current user retrieved successfully',
        type: 'object',
        properties: {
            user: {
                type: 'object',
                properties: {
                    UserID: { type: 'string' },
                    Login: { type: 'string' },
                    DisplayName: { type: 'string' },
                    Email: { type: 'string' },
                    Preferences: {
                        type: 'array',
                        items: { type: 'object' }
                    }
                }
            }
        }
    },
    403: {
        description: 'Not authenticated',
        type: 'object'
    }
};

const getCurrentUserSchema: FastifySchema = {
    response: getCurrentUserResponse
};

// ============================================================================
// Exports
// ============================================================================

export {
    loginSchema,
    logoutSchema,
    validateTokenSchema,
    permissionCheckSchema,
    getCurrentUserSchema
};