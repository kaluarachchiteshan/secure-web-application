import { z } from 'zod';
import mongoose from 'mongoose';
import { ALERT_STATUSES, KNOWLEDGE_CATEGORIES, ROLES, SCAN_INTERVALS, SEVERITIES } from '../utils/constants.js';
import { normalizeUrl } from '../utils/helpers.js';

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), { message: 'Invalid id' });
const email = z.string().trim().toLowerCase().email('Invalid email address').max(254);
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/i, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const websiteUrl = z
  .string()
  .trim()
  .min(1, 'Website URL is required')
  .max(2048)
  .transform((value, ctx) => {
    try {
      const normalised = normalizeUrl(value);
      const { protocol, hostname } = new URL(normalised);
      const plausibleHost = hostname.includes('.') || hostname === 'localhost' || hostname.startsWith('[');
      if (!['http:', 'https:'].includes(protocol) || !plausibleHost) {
        throw new Error('invalid');
      }
      return normalised;
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid http(s) URL or domain' });
      return z.NEVER;
    }
  });

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const idParams = z.object({ id: objectId });
export const websiteIdParams = z.object({ websiteId: objectId });

// ---- Auth ----
export const registerBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password,
});
export const loginBody = z.object({ email, password: z.string().min(1, 'Password is required').max(128) });
export const updateProfileBody = z.object({ name: z.string().trim().min(2).max(80) });
export const changePasswordBody = z
  .object({ currentPassword: z.string().min(1, 'Current password is required'), newPassword: password })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });
export const forgotPasswordBody = z.object({ email });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(200), newPassword: password });

// ---- Websites ----
export const createWebsiteBody = z.object({
  websiteName: z.string().trim().min(1, 'Website name is required').max(100),
  websiteURL: websiteUrl,
  description: z.string().trim().max(500).optional().default(''),
  scanInterval: z.enum(Object.keys(SCAN_INTERVALS)).optional().default('daily'),
});
export const updateWebsiteBody = createWebsiteBody
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' });
export const listWebsitesQuery = z.object({
  ...pagination,
  search: z.string().trim().max(100).optional(),
  risk: z.enum(SEVERITIES).optional(),
  sort: z.enum(['newest', 'oldest', 'name', 'score', 'lastScanned']).default('newest'),
});

// ---- Scans ----
export const runScanBody = z.object({ websiteId: objectId });
export const quickScanBody = z.object({ url: websiteUrl });
export const listScansQuery = z.object({ ...pagination, websiteId: objectId.optional() });

// ---- Alerts ----
export const listAlertsQuery = z.object({
  ...pagination,
  severity: z.enum(SEVERITIES).optional(),
  status: z.enum(ALERT_STATUSES).optional(),
  websiteId: objectId.optional(),
});
export const updateAlertBody = z.object({ status: z.enum(ALERT_STATUSES) });
export const bulkAlertBody = z.object({
  status: z.enum(['resolved', 'dismissed']),
  ids: z.array(objectId).min(1).max(200).optional(),
});

// ---- Knowledge ----
export const listKnowledgeQuery = z.object({
  category: z.enum(KNOWLEDGE_CATEGORIES).optional(),
  search: z.string().trim().max(100).optional(),
});
export const topicParams = z.object({ topicId: z.string().trim().regex(/^[a-z0-9-]{1,80}$/i, 'Invalid topic id') });

// ---- Admin ----
export const adminListQuery = z.object({ ...pagination, search: z.string().trim().max(100).optional() });
export const updateRoleBody = z.object({ role: z.enum(ROLES) });
