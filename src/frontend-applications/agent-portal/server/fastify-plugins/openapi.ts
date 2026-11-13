/**
 * Copyright (C) 2006-2024 KIX Service Software GmbH, https://www.kixdesk.com
 * --
 * This software comes with ABSOLUTELY NO WARRANTY. For details, see
 * the enclosed file LICENSE for license information (GPL3). If you
 * did not receive this file, see https://www.gnu.org/licenses/gpl-3.0.txt.
 * --
 */

import fp from 'fastify-plugin';
import swagger from '@fastify/swagger';
import scalar from '@scalar/fastify-api-reference';

const swaggerConfig = {
    openapi: {
        openapi: '3.1.2',
        info: {
            title: 'KIX Frontend API',
            description: 'REST API for KIX frontend clients.',
            contact: {
                name: 'KIX Service Software GmbH',
                url: 'https://kixdesk.com',
                email: 'info@kixdesk.com',
            },
            version: '37.2.0',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Default URL',
            }
        ],
    },
};

const scalarConfig = {
    title: 'KIX FE API Reference',
    url: '/openapi.json',
    authentication: {

    }
};

export default fp(async (fastify) => {
    await fastify.register(swagger, swaggerConfig);

    fastify.get('/openapi.json', async (request, reply) => {
        return fastify.swagger();
    });

    await fastify.register(scalar, {
        routePrefix: '/api-reference',
        configuration: scalarConfig
    });
});