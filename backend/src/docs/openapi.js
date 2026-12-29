/**
 * OpenAPI 3 description of the SecureWeb REST API (served at /api/docs).
 */
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (description = 'OK') => ({ description });
const body = (properties, required = []) => ({ required: true, ...json({ type: 'object', properties, required }) });
const idParam = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'string' } });
const pageParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
];
const str = { type: 'string' };
const secured = [{ bearerAuth: [] }, { apiKeyAuth: [] }];

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SecureWeb API',
    version: '2.0.0',
    description:
      'Web application security monitoring: website inventory, TLS/header/DNS/port scanning, alerts and reports. ' +
      'Authenticate with `Authorization: Bearer <token>` (from /auth/login) or `X-API-Key: sw_...`.',
  },
  servers: [{ url: '/api' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
    },
  },
  tags: ['Auth', 'Websites', 'Scans', 'Alerts', 'Reports', 'Knowledge', 'Admin'].map((name) => ({ name })),
  paths: {
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Create an account', requestBody: body({ name: str, email: str, password: str }, ['name', 'email', 'password']), responses: { 201: ok('Created'), 409: ok('Email in use') } },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Sign in and receive a JWT', requestBody: body({ email: str, password: str }, ['email', 'password']), responses: { 200: ok(), 401: ok('Invalid credentials'), 423: ok('Account locked') } },
    },
    '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Request a password reset token', requestBody: body({ email: str }, ['email']), responses: { 200: ok() } } },
    '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Reset password with a token', requestBody: body({ token: str, newPassword: str }, ['token', 'newPassword']), responses: { 200: ok(), 400: ok('Invalid token') } } },
    '/auth/profile': {
      get: { tags: ['Auth'], summary: 'Current user', security: secured, responses: { 200: ok() } },
      patch: { tags: ['Auth'], summary: 'Update display name', security: secured, requestBody: body({ name: str }, ['name']), responses: { 200: ok() } },
    },
    '/auth/change-password': { post: { tags: ['Auth'], summary: 'Change password (signs out other sessions)', security: secured, requestBody: body({ currentPassword: str, newPassword: str }, ['currentPassword', 'newPassword']), responses: { 200: ok() } } },
    '/auth/logout-all': { post: { tags: ['Auth'], summary: 'Invalidate every issued token', security: secured, responses: { 200: ok() } } },
    '/auth/api-key': {
      post: { tags: ['Auth'], summary: 'Generate (or rotate) the developer API key', security: secured, responses: { 201: ok('Key returned once') } },
      delete: { tags: ['Auth'], summary: 'Revoke the developer API key', security: secured, responses: { 200: ok() } },
    },
    '/websites': {
      get: { tags: ['Websites'], summary: 'List my websites', security: secured, parameters: [...pageParams, { name: 'search', in: 'query', schema: str }, { name: 'risk', in: 'query', schema: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] } }, { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'oldest', 'name', 'score', 'lastScanned'] } }], responses: { 200: ok() } },
      post: { tags: ['Websites'], summary: 'Add a website', security: secured, requestBody: body({ websiteName: str, websiteURL: str, description: str, scanInterval: { type: 'string', enum: ['manual', 'hourly', 'daily', 'weekly', 'monthly'] } }, ['websiteName', 'websiteURL']), responses: { 201: ok(), 409: ok('Duplicate') } },
    },
    '/websites/{id}': {
      parameters: [idParam()],
      get: { tags: ['Websites'], summary: 'Get a website', security: secured, responses: { 200: ok(), 404: ok('Not found') } },
      patch: { tags: ['Websites'], summary: 'Update a website', security: secured, requestBody: body({ websiteName: str, websiteURL: str, description: str, scanInterval: str }), responses: { 200: ok() } },
      delete: { tags: ['Websites'], summary: 'Delete a website with its scans and alerts', security: secured, responses: { 200: ok() } },
    },
    '/websites/{id}/badge.svg': { get: { tags: ['Websites'], summary: 'Public embeddable score badge', parameters: [idParam()], responses: { 200: ok('SVG image') } } },
    '/scans': {
      get: { tags: ['Scans'], summary: 'Scan history', security: secured, parameters: [...pageParams, { name: 'websiteId', in: 'query', schema: str }], responses: { 200: ok() } },
      post: { tags: ['Scans'], summary: 'Scan a monitored website now', security: secured, requestBody: body({ websiteId: str }, ['websiteId']), responses: { 201: ok(), 409: ok('Scan already running') } },
    },
    '/scans/quick': { post: { tags: ['Scans'], summary: 'Anonymous quick scan (not stored, no port probe, rate limited)', requestBody: body({ url: str }, ['url']), responses: { 200: ok(), 400: ok('Invalid or private target') } } },
    '/scans/metrics': { get: { tags: ['Scans'], summary: 'Dashboard metrics', security: secured, responses: { 200: ok() } } },
    '/scans/latest/{websiteId}': { get: { tags: ['Scans'], summary: 'Latest scan of a website', security: secured, parameters: [idParam('websiteId')], responses: { 200: ok() } } },
    '/scans/{id}': { get: { tags: ['Scans'], summary: 'Get a scan', security: secured, parameters: [idParam()], responses: { 200: ok() } } },
    '/alerts': { get: { tags: ['Alerts'], summary: 'List alerts', security: secured, parameters: [...pageParams, { name: 'severity', in: 'query', schema: str }, { name: 'status', in: 'query', schema: str }, { name: 'websiteId', in: 'query', schema: str }], responses: { 200: ok() } } },
    '/alerts/bulk': { patch: { tags: ['Alerts'], summary: 'Resolve/dismiss many active alerts', security: secured, requestBody: body({ status: { type: 'string', enum: ['resolved', 'dismissed'] }, ids: { type: 'array', items: str } }, ['status']), responses: { 200: ok() } } },
    '/alerts/{id}': {
      parameters: [idParam()],
      patch: { tags: ['Alerts'], summary: 'Change alert status', security: secured, requestBody: body({ status: { type: 'string', enum: ['active', 'resolved', 'dismissed'] } }, ['status']), responses: { 200: ok() } },
      delete: { tags: ['Alerts'], summary: 'Delete an alert', security: secured, responses: { 200: ok() } },
    },
    '/reports/{websiteId}/pdf': { get: { tags: ['Reports'], summary: 'PDF audit report of the latest scan', security: secured, parameters: [idParam('websiteId')], responses: { 200: ok('application/pdf'), 404: ok('No scans yet') } } },
    '/reports/{websiteId}/csv': { get: { tags: ['Reports'], summary: 'CSV export of scan history and findings', security: secured, parameters: [idParam('websiteId')], responses: { 200: ok('text/csv') } } },
    '/knowledge': { get: { tags: ['Knowledge'], summary: 'List articles', parameters: [{ name: 'category', in: 'query', schema: str }, { name: 'search', in: 'query', schema: str }], responses: { 200: ok() } } },
    '/knowledge/{topicId}': { get: { tags: ['Knowledge'], summary: 'Get an article', parameters: [idParam('topicId')], responses: { 200: ok() } } },
    '/admin/analytics': { get: { tags: ['Admin'], summary: 'Platform analytics and system status', security: secured, responses: { 200: ok(), 403: ok('Admins only') } } },
    '/admin/users': { get: { tags: ['Admin'], summary: 'List users', security: secured, parameters: [...pageParams, { name: 'search', in: 'query', schema: str }], responses: { 200: ok() } } },
    '/admin/users/{id}/role': { patch: { tags: ['Admin'], summary: 'Change a user role', security: secured, parameters: [idParam()], requestBody: body({ role: { type: 'string', enum: ['user', 'admin'] } }, ['role']), responses: { 200: ok() } } },
    '/admin/users/{id}': { delete: { tags: ['Admin'], summary: 'Delete a user and their data', security: secured, parameters: [idParam()], responses: { 200: ok() } } },
    '/admin/websites': { get: { tags: ['Admin'], summary: 'List all websites', security: secured, parameters: [...pageParams, { name: 'search', in: 'query', schema: str }], responses: { 200: ok() } } },
    '/health': { get: { summary: 'Liveness / readiness', responses: { 200: ok(), 503: ok('Database unavailable') } } },
  },
};
