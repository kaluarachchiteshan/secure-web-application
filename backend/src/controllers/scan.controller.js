import ScanResult from '../models/ScanResult.js';
import Website from '../models/Website.js';
import Alert from '../models/Alert.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate } from '../utils/helpers.js';
import { ownerFilter } from '../middleware/auth.js';
import { quickScan, scanWebsite } from '../services/scan.service.js';
import { countBySeverity } from '../services/scanner/scoring.js';
import { findAccessibleWebsite } from './website.controller.js';

export const runScan = async (req, res) => {
  const website = await findAccessibleWebsite(req, req.body.websiteId);
  const scan = await scanWebsite(website, { trigger: req.authMethod === 'api-key' ? 'api' : 'manual' });
  res.status(201).json({ success: true, message: `Scan completed for ${website.websiteURL}`, scan });
};

export const runQuickScan = async (req, res) => {
  const scan = await quickScan(req.body.url);
  res.json({ success: true, message: `Quick scan completed for ${scan.targetUrl}`, scan });
};

export const listScans = async (req, res) => {
  const { page, limit, websiteId } = req.query;
  const filter = ownerFilter(req);
  if (websiteId) {
    await findAccessibleWebsite(req, websiteId);
    filter.websiteId = String(websiteId);
  }

  const [total, scans] = await Promise.all([
    ScanResult.countDocuments(filter),
    ScanResult.find(filter)
      .sort({ scanDate: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('websiteId', 'websiteName websiteURL'),
  ]);
  res.json({ success: true, scans, ...paginate({ page, limit, total }) });
};

export const getScan = async (req, res) => {
  const scan = await ScanResult.findOne(ownerFilter(req, { _id: req.params.id })).populate(
    'websiteId',
    'websiteName websiteURL'
  );
  if (!scan) throw ApiError.notFound('Scan not found');
  res.json({ success: true, scan });
};

export const getLatestScan = async (req, res) => {
  const website = await findAccessibleWebsite(req, req.params.websiteId);
  const scan = await ScanResult.findOne({ websiteId: website._id }).sort({ scanDate: -1 });
  res.json({ success: true, scan });
};

/** Aggregated dashboard metrics for the current user. */
export const getMetrics = async (req, res) => {
  const userId = req.user._id;
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [websites, latestPerSite, recentScans, activeAlerts, activeAlertsCount, trend] = await Promise.all([
    Website.find({ userId }).select('websiteName websiteURL lastSecurityScore lastRiskLevel lastScannedAt').lean(),
    ScanResult.aggregate([
      { $match: { userId } },
      { $sort: { scanDate: -1 } },
      { $group: { _id: '$websiteId', vulnerabilities: { $first: '$vulnerabilities' } } },
    ]),
    ScanResult.find({ userId })
      .sort({ scanDate: -1 })
      .limit(5)
      .select('websiteId securityScore grade riskLevel scanDate trigger')
      .populate('websiteId', 'websiteName websiteURL'),
    Alert.find({ userId, status: 'active' })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('websiteId', 'websiteName'),
    Alert.countDocuments({ userId, status: 'active' }),
    ScanResult.aggregate([
      { $match: { userId, scanDate: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$scanDate' } },
          avgScore: { $avg: '$securityScore' },
          scans: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const existingSiteIds = new Set(websites.map((w) => String(w._id)));
  const latestVulns = latestPerSite.filter((s) => existingSiteIds.has(String(s._id))).flatMap((s) => s.vulnerabilities);
  const severity = countBySeverity(latestVulns);
  const scored = websites.filter((w) => typeof w.lastSecurityScore === 'number');
  const avgSecurityScore = scored.length
    ? Math.round(scored.reduce((sum, w) => sum + w.lastSecurityScore, 0) / scored.length)
    : null;

  res.json({
    success: true,
    metrics: {
      totalWebsites: websites.length,
      scannedWebsites: scored.length,
      avgSecurityScore,
      totalVulnerabilities: latestVulns.length,
      criticalCount: severity.Critical,
      highCount: severity.High,
      mediumCount: severity.Medium,
      lowCount: severity.Low,
      activeAlertsCount,
      recentScans,
      activeAlerts,
      siteScores: scored
        .map((w) => ({ id: w._id, name: w.websiteName, score: w.lastSecurityScore, risk: w.lastRiskLevel }))
        .sort((a, b) => a.score - b.score)
        .slice(0, 8),
      scoreTrend: trend.map((t) => ({ date: t._id, avgScore: Math.round(t.avgScore), scans: t.scans })),
    },
  });
};
