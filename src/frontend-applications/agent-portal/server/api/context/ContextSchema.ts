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
// GET /context/:contextId/configuration - Load Context Configuration
// ============================================================================

const loadContextConfigurationParams: FastifySchema['params'] = {
    type: 'object',
    properties: {
        contextId: { type: 'string' }
    },
    required: ['contextId']
};

const loadContextConfigurationResponse: FastifySchema['response'] = {
    200: {
        description: 'Context configuration retrieved successfully',
        type: 'object',
        properties: {
            configuration: {
                type: 'object'
            }
        }
    },
    404: {
        description: 'Context configuration not found',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    }
};

const loadContextConfigurationSchema: FastifySchema = {
    params: loadContextConfigurationParams,
    response: loadContextConfigurationResponse
};

// ============================================================================
// GET /context/configurations - Load All Context Configurations
// ============================================================================

const loadContextConfigurationsQuerystring: FastifySchema['querystring'] = {
    type: 'object',
    properties: {
        application: { type: 'string' }
    }
};

const loadContextConfigurationsResponse: FastifySchema['response'] = {
    200: {
        description: 'Context configurations retrieved successfully',
        type: 'object',
        properties: {
            configurations: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    },
    404: {
        description: 'No configurations found',
        type: 'object',
        properties: {
            configurations: {
                type: 'array',
                items: {
                    type: 'object'
                }
            }
        }
    }
};

const loadContextConfigurationsSchema: FastifySchema = {
    querystring: loadContextConfigurationsQuerystring,
    response: loadContextConfigurationsResponse
};

// ============================================================================
// POST /context/configurations - Rebuild Configuration Cache
// ============================================================================

const rebuildConfigurationResponse: FastifySchema['response'] = {
    201: {
        description: 'Configuration cache rebuilt successfully',
        type: 'object'
    },
    400: {
        description: 'Error rebuilding configuration',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    }
};

const rebuildConfigurationSchema: FastifySchema = {
    response: rebuildConfigurationResponse
};

// ============================================================================
// GET /context/store - Load Stored Contexts
// ============================================================================

const loadStoredContextsResponse: FastifySchema['response'] = {
    200: {
        description: 'Stored contexts retrieved successfully',
        type: 'object',
        properties: {
            contextList: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        instanceId: { type: 'string' },
                        name: { type: 'string' },
                        contextId: { type: 'string' },
                        filters: {
                            type: 'array',
                            items: {
                                type: 'object'
                            }
                        }
                    }
                }
            }
        }
    }
};

const loadStoredContextsSchema: FastifySchema = {
    response: loadStoredContextsResponse
};

// ============================================================================
// POST /context/store - Store Context
// ============================================================================

const storeContextBody: FastifySchema['body'] = {
    type: 'object',
    properties: {
        instanceId: { type: 'string' },
        name: { type: 'string' },
        contextId: { type: 'string' },
        filters: {
            type: 'array',
            items: {
                type: 'object'
            }
        }
    },
    required: ['instanceId', 'name', 'contextId']
};

const storeContextResponse: FastifySchema['response'] = {
    201: {
        description: 'Context stored successfully',
        type: 'object'
    },
    400: {
        description: 'Bad request',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    }
};

const storeContextSchema: FastifySchema = {
    body: storeContextBody,
    response: storeContextResponse
};

// ============================================================================
// DELETE /context/store/:instanceId - Remove Stored Context
// ============================================================================

const removeStoredContextParams: FastifySchema['params'] = {
    type: 'object',
    properties: {
        instanceId: { type: 'string' }
    },
    required: ['instanceId']
};

const removeStoredContextResponse: FastifySchema['response'] = {
    204: {
        description: 'Stored context removed successfully',
        type: 'object'
    },
    400: {
        description: 'Bad request',
        type: 'object',
        properties: {
            message: { type: 'string' }
        }
    }
};

const removeStoredContextSchema: FastifySchema = {
    params: removeStoredContextParams,
    response: removeStoredContextResponse
};

// ============================================================================
// Exports
// ============================================================================

export {
    loadContextConfigurationSchema,
    loadContextConfigurationsSchema,
    rebuildConfigurationSchema,
    loadStoredContextsSchema,
    storeContextSchema,
    removeStoredContextSchema
};