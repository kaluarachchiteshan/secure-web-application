export const ROLES = Object.freeze(['user', 'admin']);

export const SEVERITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical']);

export const ALERT_STATUSES = Object.freeze(['active', 'resolved', 'dismissed']);

export const ALERT_TYPES = Object.freeze({
  SSL_INVALID: 'Invalid SSL certificate',
  SSL_EXPIRING: 'SSL certificate expiring',
  MISSING_HEADERS: 'Missing security headers',
  DOWNTIME: 'Website downtime',
  HIGH_RISK: 'High-risk vulnerabilities',
  EXPOSED_PORTS: 'Exposed network ports',
  SCORE_REGRESSION: 'Security score regression',
});

export const SCAN_INTERVALS = Object.freeze({
  manual: null,
  hourly: 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
});

export const KNOWLEDGE_CATEGORIES = Object.freeze([
  'OWASP Top 10',
  'Injection',
  'Authentication',
  'Security Architecture',
  'Defensive Coding',
  'General Security',
]);

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
