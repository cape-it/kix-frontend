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