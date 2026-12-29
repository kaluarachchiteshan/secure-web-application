import { describe, expect, it } from 'vitest';
import { escapeRegex, normalizeUrl, paginate } from '../../src/utils/helpers.js';
import { csvCell } from '../../src/services/report.service.js';
import { deriveAlertConditions } from '../../src/services/alert.service.js';
import { ALERT_TYPES } from '../../src/utils/constants.js';

describe('helpers', () => {
  it('normalises URLs', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('HTTP://Example.com/')).toBe('http://example.com');
    expect(normalizeUrl('https://example.com/app?x=1#top')).toBe('https://example.com/app?x=1');
  });

  it('escapes regular expression metacharacters', () => {
    expect(new RegExp(escapeRegex('a.b*(c)')).test('a.b*(c)')).toBe(true);
    expect(new RegExp(escapeRegex('a.b')).test('axb')).toBe(false);
  });

  it('builds pagination metadata', () => {
    expect(paginate({ page: 2, limit: 10, total: 25 })).toEqual({ page: 2, limit: 10, total: 25, pages: 3 });
    expect(paginate({ page: 1, limit: 10, total: 0 }).pages).toBe(1);
  });

  it('escapes CSV cells and neutralises formula injection', () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell(null)).toBe('""');
  });
});

describe('alert conditions', () => {
  const website = { websiteName: 'Site', websiteURL: 'https://site.dev' };
  const base = { reachable: true, riskLevel: 'Low', securityScore: 90, grade: 'A', sslDetails: { daysRemaining: 60 }, vulnerabilities: [] };

  it('raises nothing for a clean scan', () => {
    expect(deriveAlertConditions(website, base)).toEqual([]);
  });

  it('raises downtime, certificate and regression alerts', () => {
    const scan = {
      ...base,
      reachable: false,
      riskLevel: 'High',
      securityScore: 50,
      vulnerabilities: [{ id: 'ssl-invalid', severity: 'Critical' }],
    };
    const types = deriveAlertConditions(website, scan, { securityScore: 90 }).map((c) => c.alertType);
    expect(types).toEqual(
      expect.arrayContaining([ALERT_TYPES.DOWNTIME, ALERT_TYPES.SSL_INVALID, ALERT_TYPES.HIGH_RISK, ALERT_TYPES.SCORE_REGRESSION])
    );
  });
});
