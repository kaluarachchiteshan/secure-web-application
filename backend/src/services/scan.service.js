import ScanResult from '../models/ScanResult.js';
import { ApiError } from '../utils/ApiError.js';
import { runSecurityScan } from './scanner/index.js';
import { syncAlertsForScan } from './alert.service.js';

/** Website IDs currently being scanned (prevents duplicate concurrent scans). */
const inFlight = new Set();

export const isScanInProgress = (websiteId) => inFlight.has(String(websiteId));

/**
 * Scans a monitored website, persists the result, updates the website summary
 * and synchronises alerts.
 */
export const scanWebsite = async (website, { trigger = 'manual' } = {}) => {
  const key = String(website._id);
  if (inFlight.has(key)) throw ApiError.conflict('A scan for this website is already running');

  inFlight.add(key);
  try {
    const previousScan = await ScanResult.findOne({ websiteId: website._id })
      .sort({ scanDate: -1 })
      .select('securityScore')
      .lean();

    const result = await runSecurityScan(website.websiteURL, { probePorts: true });

    const scan = await ScanResult.create({
      ...result,
      websiteId: website._id,
      userId: website.userId,
      trigger,
    });

    website.set({
      lastScannedAt: result.scanDate,
      lastSecurityScore: result.securityScore,
      lastRiskLevel: result.riskLevel,
    });
    await website.save();

    await syncAlertsForScan(website, result, previousScan);
    return scan;
  } finally {
    inFlight.delete(key);
  }
};

/** Ad-hoc scan that is not persisted (used by the public quick-scan endpoint). */
export const quickScan = (url) => runSecurityScan(url, { probePorts: false });
