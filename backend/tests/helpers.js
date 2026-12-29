import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import { signAccessToken } from '../src/services/auth.service.js';

export const app = createApp();
export const api = () => request(app);

let counter = 0;

/** Creates a user directly in the database and returns it with a valid bearer token. */
export const createUser = async (overrides = {}) => {
  counter += 1;
  const user = await User.create({
    name: `User ${counter}`,
    email: `user${counter}@test.dev`,
    password: 'Password123',
    role: 'user',
    ...overrides,
  });
  return { user, token: signAccessToken(user), auth: { Authorization: `Bearer ${signAccessToken(user)}` } };
};

export const sampleScanResult = (overrides = {}) => ({
  targetUrl: 'https://example.com/',
  reachable: true,
  statusCode: 200,
  securityScore: 55,
  grade: 'F',
  riskLevel: 'High',
  httpsEnabled: true,
  httpsRedirect: true,
  sslDetails: { valid: true, daysRemaining: 90, issuer: 'Test CA', validTo: '2030-01-01', protocol: 'TLSv1.3' },
  headerAudit: {
    hsts: false,
    csp: false,
    xFrameOptions: true,
    xContentTypeOptions: true,
    referrerPolicy: true,
    permissionsPolicy: true,
    serverExposure: 'None',
    insecureCookies: [],
  },
  dnsAudit: { hasSpf: true, spfRecord: 'v=spf1 -all', hasDmarc: true, dmarcRecord: 'v=DMARC1; p=reject', mxRecords: [] },
  portAudit: { skipped: false, scannedPortsCount: 10, openPorts: [] },
  vulnerabilities: [
    { id: 'header-hsts', name: 'Missing HSTS', category: 'headers', severity: 'High', description: 'd', recommendation: 'r' },
    { id: 'header-csp', name: 'Missing CSP', category: 'headers', severity: 'High', description: 'd', recommendation: 'r' },
  ],
  responseTimeMs: 120,
  scanDate: new Date(),
  ...overrides,
});
