import Alert from '../models/Alert.js';
import { ALERT_TYPES } from '../utils/constants.js';

/**
 * Derives the alert conditions raised by a scan. Each condition has a stable
 * `alertType`, so repeated scans update one alert instead of creating spam.
 */
export const deriveAlertConditions = (website, scan, previousScan) => {
  const ids = new Set(scan.vulnerabilities.map((v) => v.id));
  const name = website.websiteName;
  const conditions = [];

  if (!scan.reachable) {
    conditions.push({
      alertType: ALERT_TYPES.DOWNTIME,
      severity: 'Critical',
      title: `${name} is unreachable`,
      message: `The scanner received no HTTP response from ${website.websiteURL}.`,
    });
  }

  if (ids.has('https-disabled') || ids.has('https-unreachable') || ids.has('ssl-invalid')) {
    conditions.push({
      alertType: ALERT_TYPES.SSL_INVALID,
      severity: 'Critical',
      title: `HTTPS / certificate problem on ${name}`,
      message: 'HTTPS is disabled, unreachable, or the certificate is invalid, expired or untrusted.',
    });
  }

  if (ids.has('ssl-expiring')) {
    conditions.push({
      alertType: ALERT_TYPES.SSL_EXPIRING,
      severity: 'High',
      title: `Certificate for ${name} expires soon`,
      message: `The TLS certificate expires in ${scan.sslDetails.daysRemaining} day(s). Renew it before visitors see browser warnings.`,
    });
  }

  if (scan.reachable && (ids.has('header-hsts') || ids.has('header-csp'))) {
    const missing = [ids.has('header-hsts') && 'HSTS', ids.has('header-csp') && 'Content-Security-Policy'].filter(Boolean);
    conditions.push({
      alertType: ALERT_TYPES.MISSING_HEADERS,
      severity: 'High',
      title: `Critical security headers missing on ${name}`,
      message: `Missing: ${missing.join(', ')}.`,
    });
  }

  const exposedPorts = scan.vulnerabilities.filter((v) => v.id.startsWith('port-'));
  if (exposedPorts.length > 0) {
    conditions.push({
      alertType: ALERT_TYPES.EXPOSED_PORTS,
      severity: exposedPorts.some((p) => p.severity === 'Critical') ? 'Critical' : 'High',
      title: `Exposed service ports on ${name}`,
      message: exposedPorts.map((p) => p.name).join('; '),
    });
  }

  if (['High', 'Critical'].includes(scan.riskLevel)) {
    conditions.push({
      alertType: ALERT_TYPES.HIGH_RISK,
      severity: scan.riskLevel,
      title: `${scan.riskLevel} risk level on ${name}`,
      message: `Latest scan found ${scan.vulnerabilities.length} issue(s); security score is ${scan.securityScore}/100 (grade ${scan.grade}).`,
    });
  }

  if (previousScan && previousScan.securityScore - scan.securityScore >= 10) {
    conditions.push({
      alertType: ALERT_TYPES.SCORE_REGRESSION,
      severity: 'Medium',
      title: `Security score dropped on ${name}`,
      message: `Score fell from ${previousScan.securityScore} to ${scan.securityScore} since the previous scan.`,
    });
  }

  return conditions;
};

/**
 * Creates/updates alerts for raised conditions and auto-resolves active alerts
 * whose condition is no longer present. Score regressions are one-off events
 * and are never auto-resolved.
 */
export const syncAlertsForScan = async (website, scan, previousScan) => {
  const conditions = deriveAlertConditions(website, scan, previousScan);
  const raisedTypes = new Set(conditions.map((c) => c.alertType));
  const now = new Date();

  for (const condition of conditions) {
    const existing = await Alert.findOne({
      websiteId: website._id,
      alertType: condition.alertType,
      status: 'active',
    });

    if (existing && condition.alertType !== ALERT_TYPES.SCORE_REGRESSION) {
      existing.set({ ...condition, lastSeenAt: now, occurrences: existing.occurrences + 1 });
      await existing.save();
    } else {
      await Alert.create({ ...condition, websiteId: website._id, userId: website.userId, lastSeenAt: now });
    }
  }

  const resolvable = Object.values(ALERT_TYPES).filter(
    (type) => type !== ALERT_TYPES.SCORE_REGRESSION && !raisedTypes.has(type)
  );
  await Alert.updateMany(
    { websiteId: website._id, status: 'active', alertType: { $in: resolvable } },
    { $set: { status: 'resolved', resolvedAt: now, autoResolved: true } }
  );

  return conditions.length;
};
