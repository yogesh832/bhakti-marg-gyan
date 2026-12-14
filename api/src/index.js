const { app } = require('@azure/functions');
const { createProxyHandler } = require('./proxy.cjs');

app.http('backendGateway', {
  route: '{*path}',
  methods: ['GET', 'HEAD', 'POST'],
  authLevel: 'anonymous',
  handler: createProxyHandler({ origin: process.env.BHAKTI_API_ORIGIN }),
});
