import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/services/scanner/index.js', () => ({ runSecurityScan: vi.fn() }));

const { runSecurityScan } = await import('../../src/services/scanner/index.js');
const { api, createUser, sampleScanResult } = await import('../helpers.js');
const { default: Alert } = await import('../../src/models/Alert.js');

const addSite = async (auth) =>
  (await api().post('/api/websites').set(auth).send({ websiteName: 'Shop', websiteURL: 'shop.dev' })).body.website;

describe('scans, alerts and reports', () => {
  beforeEach(() => {
    runSecurityScan.mockReset();
    runSecurityScan.mockResolvedValue(sampleScanResult());
  });

  it('runs a scan, stores it and updates the website summary', async () => {
    const { auth } = await createUser();
    const site = await addSite(auth);

    const res = await api().post('/api/scans').set(auth).send({ websiteId: site._id });
    expect(res.status).toBe(201);
    expect(res.body.scan).toMatchObject({ securityScore: 55, grade: 'F', trigger: 'manual' });

    const updated = await api().get(`/api/websites/${site._id}`).set(auth);
    expect(updated.body.website).toMatchObject({ lastSecurityScore: 55, lastRiskLevel: 'High' });

    const history = await api().get(`/api/scans?websiteId=${site._id}`).set(auth);
    expect(history.body.total).toBe(1);
  });

  it('de-duplicates alerts across scans and auto-resolves fixed issues', async () => {
    const { auth } = await createUser();
    const site = await addSite(auth);

    await api().post('/api/scans').set(auth).send({ websiteId: site._id });
    await api().post('/api/scans').set(auth).send({ websiteId: site._id });

    const headerAlerts = await Alert.find({ alertType: 'Missing security headers' });
    expect(headerAlerts).toHaveLength(1);
    expect(headerAlerts[0].occurrences).toBe(2);

    runSecurityScan.mockResolvedValue(
      sampleScanResult({ securityScore: 100, grade: 'A+', riskLevel: 'Low', vulnerabilities: [] })
    );
    await api().post('/api/scans').set(auth).send({ websiteId: site._id });

    const alerts = await api().get('/api/alerts?status=active').set(auth);
    expect(alerts.body.total).toBe(0);
    expect(alerts.body.summary.resolved).toBeGreaterThan(0);
  });

  it('lets users manage only their own alerts', async () => {
    const owner = await createUser();
    const other = await createUser();
    const site = await addSite(owner.auth);
    await api().post('/api/scans').set(owner.auth).send({ websiteId: site._id });
    const alert = await Alert.findOne();

    expect((await api().patch(`/api/alerts/${alert._id}`).set(other.auth).send({ status: 'resolved' })).status).toBe(404);
    expect((await api().patch(`/api/alerts/${alert._id}`).set(owner.auth).send({ status: 'dismissed' })).status).toBe(200);

    const bulk = await api().patch('/api/alerts/bulk').set(owner.auth).send({ status: 'resolved' });
    expect(bulk.status).toBe(200);
  });

  it('returns dashboard metrics', async () => {
    const { auth } = await createUser();
    const site = await addSite(auth);
    await api().post('/api/scans').set(auth).send({ websiteId: site._id });

    const res = await api().get('/api/scans/metrics').set(auth);
    expect(res.body.metrics).toMatchObject({ totalWebsites: 1, avgSecurityScore: 55, highCount: 2 });
    expect(res.body.metrics.siteScores).toHaveLength(1);
    expect(res.body.metrics.scoreTrend).toHaveLength(1);
  });

  it('generates PDF and CSV reports only after a scan exists', async () => {
    const { auth } = await createUser();
    const site = await addSite(auth);
    expect((await api().get(`/api/reports/${site._id}/pdf`).set(auth)).status).toBe(404);

    await api().post('/api/scans').set(auth).send({ websiteId: site._id });

    const pdf = await api().get(`/api/reports/${site._id}/pdf`).set(auth);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');

    const csv = await api().get(`/api/reports/${site._id}/csv`).set(auth);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('Missing HSTS');
  });

  it('runs anonymous quick scans without persisting', async () => {
    const res = await api().post('/api/scans/quick').send({ url: 'example.com' });
    expect(res.status).toBe(200);
    expect(runSecurityScan).toHaveBeenCalledWith('https://example.com', { probePorts: false });
  });
});
