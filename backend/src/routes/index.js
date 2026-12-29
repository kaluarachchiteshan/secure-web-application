import { Router } from 'express';
import { asyncHandler as h } from '../utils/helpers.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter, quickScanLimiter, scanLimiter } from '../middleware/rateLimit.js';
import * as s from '../validators/schemas.js';

import * as auth from '../controllers/auth.controller.js';
import * as websites from '../controllers/website.controller.js';
import * as scans from '../controllers/scan.controller.js';
import * as alerts from '../controllers/alert.controller.js';
import * as reports from '../controllers/report.controller.js';
import * as knowledge from '../controllers/knowledge.controller.js';
import * as admin from '../controllers/admin.controller.js';

// ---- Auth ----
const authRouter = Router();
authRouter.post('/register', authLimiter, validate({ body: s.registerBody }), h(auth.register));
authRouter.post('/login', authLimiter, validate({ body: s.loginBody }), h(auth.login));
authRouter.post('/forgot-password', authLimiter, validate({ body: s.forgotPasswordBody }), h(auth.forgotPassword));
authRouter.post('/reset-password', authLimiter, validate({ body: s.resetPasswordBody }), h(auth.resetPassword));
authRouter.use(authenticate);
authRouter.get('/profile', auth.getProfile);
authRouter.patch('/profile', validate({ body: s.updateProfileBody }), h(auth.updateProfile));
authRouter.post('/change-password', authLimiter, validate({ body: s.changePasswordBody }), h(auth.changePassword));
authRouter.post('/logout-all', h(auth.logoutAll));
authRouter.post('/api-key', h(auth.generateApiKey));
authRouter.delete('/api-key', h(auth.revokeApiKey));

// ---- Websites ----
const websiteRouter = Router();
websiteRouter.get('/:id/badge.svg', validate({ params: s.idParams }), h(websites.getBadge)); // public
websiteRouter.use(authenticate);
websiteRouter
  .route('/')
  .get(validate({ query: s.listWebsitesQuery }), h(websites.listWebsites))
  .post(validate({ body: s.createWebsiteBody }), h(websites.createWebsite));
websiteRouter
  .route('/:id')
  .all(validate({ params: s.idParams }))
  .get(h(websites.getWebsite))
  .patch(validate({ body: s.updateWebsiteBody }), h(websites.updateWebsite))
  .delete(h(websites.deleteWebsite));

// ---- Scans ----
const scanRouter = Router();
scanRouter.post('/quick', quickScanLimiter, validate({ body: s.quickScanBody }), h(scans.runQuickScan)); // public
scanRouter.use(authenticate);
scanRouter.get('/metrics', h(scans.getMetrics));
scanRouter.get('/', validate({ query: s.listScansQuery }), h(scans.listScans));
scanRouter.post('/', scanLimiter, validate({ body: s.runScanBody }), h(scans.runScan));
scanRouter.get('/latest/:websiteId', validate({ params: s.websiteIdParams }), h(scans.getLatestScan));
scanRouter.get('/:id', validate({ params: s.idParams }), h(scans.getScan));

// ---- Alerts ----
const alertRouter = Router();
alertRouter.use(authenticate);
alertRouter.get('/', validate({ query: s.listAlertsQuery }), h(alerts.listAlerts));
alertRouter.patch('/bulk', validate({ body: s.bulkAlertBody }), h(alerts.bulkUpdateAlerts));
alertRouter.patch('/:id', validate({ params: s.idParams, body: s.updateAlertBody }), h(alerts.updateAlertStatus));
alertRouter.delete('/:id', validate({ params: s.idParams }), h(alerts.deleteAlert));

// ---- Reports ----
const reportRouter = Router();
reportRouter.use(authenticate);
reportRouter.get('/:websiteId/pdf', validate({ params: s.websiteIdParams }), h(reports.downloadPdf));
reportRouter.get('/:websiteId/csv', validate({ params: s.websiteIdParams }), h(reports.downloadCsv));

// ---- Knowledge Center (public) ----
const knowledgeRouter = Router();
knowledgeRouter.get('/', validate({ query: s.listKnowledgeQuery }), h(knowledge.listKnowledge));
knowledgeRouter.get('/:topicId', validate({ params: s.topicParams }), h(knowledge.getKnowledgeItem));

// ---- Admin ----
const adminRouter = Router();
adminRouter.use(authenticate, requireRole('admin'));
adminRouter.get('/analytics', h(admin.getAnalytics));
adminRouter.get('/users', validate({ query: s.adminListQuery }), h(admin.listUsers));
adminRouter.patch('/users/:id/role', validate({ params: s.idParams, body: s.updateRoleBody }), h(admin.updateUserRole));
adminRouter.delete('/users/:id', validate({ params: s.idParams }), h(admin.deleteUser));
adminRouter.get('/websites', validate({ query: s.adminListQuery }), h(admin.listAllWebsites));

const api = Router();
api.use('/auth', authRouter);
api.use('/websites', websiteRouter);
api.use('/scans', scanRouter);
api.use('/alerts', alertRouter);
api.use('/reports', reportRouter);
api.use('/knowledge', knowledgeRouter);
api.use('/admin', adminRouter);

export default api;
