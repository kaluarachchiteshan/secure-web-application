import { ApiError } from '../../utils/ApiError.js';
import { finding } from './findings.js';
import { computeScore } from './scoring.js';
import { assertPublicHost } from './targetGuard.js';
import { COMMON_PORTS, checkHttpsRedirect, fetchHeaders, inspectDns, inspectTls, probePorts } from './probes.js';

const LEGACY_TLS = new Set(['TLSv1', 'TLSv1.1', 'SSLv3']);

const parseTarget = (input) => {
  let value = String(input || '').trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (!url.hostname) throw new Error('missing host');
    return url;
  } catch {
    throw ApiError.badRequest('Invalid URL provided for scan');
  }
};

const analyseTransport = async (url, vulnerabilities) => {
  const result = {
    httpsEnabled: false,
    httpsRedirect: null,
    sslDetails: { valid: false, daysRemaining: 0, issuer: 'N/A', validTo: '', protocol: '' },
  };

  if (url.protocol !== 'https:') {
    vulnerabilities.push(finding('https-disabled'));
    return result;
  }

  try {
    const tlsInfo = await inspectTls(url.hostname, Number(url.port) || 443);
    result.httpsEnabled = true;
    result.sslDetails = {
      valid: tlsInfo.valid,
      daysRemaining: tlsInfo.daysRemaining,
      issuer: tlsInfo.issuer,
      validTo: tlsInfo.validTo,
      protocol: tlsInfo.protocol,
    };

    if (!tlsInfo.valid) {
      vulnerabilities.push(
        finding('ssl-invalid', tlsInfo.authorizationError ? { description: `Certificate rejected: ${tlsInfo.authorizationError}.` } : {})
      );
    } else if (tlsInfo.daysRemaining < 15) {
      vulnerabilities.push(
        finding('ssl-expiring', { description: `The certificate expires in ${tlsInfo.daysRemaining} day(s).` })
      );
    }
    if (LEGACY_TLS.has(tlsInfo.protocol)) {
      vulnerabilities.push(finding('tls-legacy', { description: `The server negotiated ${tlsInfo.protocol}.` }));
    }
  } catch (err) {
    result.sslDetails.issuer = 'Connection failed';
    vulnerabilities.push(finding('https-unreachable', { description: `TLS connection failed: ${err.message}` }));
  }

  if (!url.port || url.port === '443') {
    result.httpsRedirect = await checkHttpsRedirect(url.hostname);
    if (result.httpsRedirect === false) vulnerabilities.push(finding('http-no-redirect'));
  }

  return result;
};

const analyseHeaders = (headers, isHttps, vulnerabilities) => {
  const audit = {
    hsts: Boolean(headers['strict-transport-security']),
    csp: Boolean(headers['content-security-policy'] || headers['content-security-policy-report-only']),
    xFrameOptions: Boolean(headers['x-frame-options']) || /frame-ancestors/i.test(headers['content-security-policy'] || ''),
    xContentTypeOptions: String(headers['x-content-type-options'] || '').toLowerCase() === 'nosniff',
    referrerPolicy: Boolean(headers['referrer-policy']),
    permissionsPolicy: Boolean(headers['permissions-policy']),
    serverExposure: 'None',
    insecureCookies: [],
  };

  if (isHttps && !audit.hsts) vulnerabilities.push(finding('header-hsts'));
  if (!audit.csp) vulnerabilities.push(finding('header-csp'));
  if (!audit.xFrameOptions) vulnerabilities.push(finding('header-xfo'));
  if (!audit.xContentTypeOptions) vulnerabilities.push(finding('header-xcto'));
  if (!audit.referrerPolicy) vulnerabilities.push(finding('header-referrer'));
  if (!audit.permissionsPolicy) vulnerabilities.push(finding('header-permissions'));

  const exposed = [headers.server, headers['x-powered-by'], headers['x-aspnet-version']].filter(Boolean);
  // A bare product name ("nginx", "cloudflare") is low value; flag only when a version number leaks.
  if (exposed.length > 0) {
    audit.serverExposure = exposed.join(' | ');
    if (exposed.some((v) => /\d/.test(v)) || headers['x-powered-by']) {
      vulnerabilities.push(
        finding('server-disclosure', { description: `Response headers expose: ${audit.serverExposure}.` })
      );
    }
  }

  const cookies = [].concat(headers['set-cookie'] || []);
  audit.insecureCookies = cookies
    .filter((c) => {
      const lower = c.toLowerCase();
      return (isHttps && !lower.includes('secure')) || !lower.includes('httponly') || !lower.includes('samesite');
    })
    .map((c) => c.split('=')[0].trim())
    .slice(0, 20);

  if (audit.insecureCookies.length > 0) {
    vulnerabilities.push(
      finding('cookie-insecure', { description: `Cookies missing security flags: ${audit.insecureCookies.join(', ')}.` })
    );
  }

  return audit;
};

const analyseDns = async (hostname, vulnerabilities) => {
  const dnsInfo = await inspectDns(hostname);
  if (!dnsInfo.hasSpf) vulnerabilities.push(finding('dns-spf'));
  if (!dnsInfo.hasDmarc) vulnerabilities.push(finding('dns-dmarc'));
  const { domain: _domain, ...rest } = dnsInfo;
  return rest;
};

const analysePorts = async (hostname, vulnerabilities) => {
  const openPorts = await probePorts(hostname);
  openPorts
    .filter((p) => ['Critical', 'High'].includes(p.risk))
    .forEach((p) =>
      vulnerabilities.push({
        id: `port-${p.port}`,
        name: `Exposed Public Port ${p.port} (${p.service})`,
        category: 'network',
        severity: p.risk,
        description: `Port ${p.port} (${p.service}) accepts connections from the Internet and may allow brute-force or unauthorised data access.`,
        recommendation: `Block port ${p.port} with a firewall / security group or bind the service to 127.0.0.1.`,
      })
    );
  return { skipped: false, scannedPortsCount: COMMON_PORTS.length, openPorts };
};

/**
 * Runs a full security assessment of a URL.
 * @param {string} target URL or hostname
 * @param {{ probePorts?: boolean }} options
 */
export const runSecurityScan = async (target, options = {}) => {
  const { probePorts: shouldProbePorts = true } = options;
  const startedAt = Date.now();
  const url = parseTarget(target);
  await assertPublicHost(url.hostname);

  const vulnerabilities = [];

  const [transport, httpResult, dnsAudit, portAudit] = await Promise.all([
    analyseTransport(url, vulnerabilities),
    fetchHeaders(url.toString()).catch((err) => ({ error: err })),
    analyseDns(url.hostname, vulnerabilities),
    shouldProbePorts
      ? analysePorts(url.hostname, vulnerabilities)
      : Promise.resolve({ skipped: true, scannedPortsCount: 0, openPorts: [] }),
  ]);

  let headerAudit;
  let reachable = true;
  let statusCode = null;

  if (httpResult.error) {
    reachable = false;
    headerAudit = {
      hsts: false,
      csp: false,
      xFrameOptions: false,
      xContentTypeOptions: false,
      referrerPolicy: false,
      permissionsPolicy: false,
      serverExposure: 'Unknown',
      insecureCookies: [],
    };
    vulnerabilities.push(finding('site-unreachable', { description: `No HTTP response: ${httpResult.error.message}` }));
  } else {
    statusCode = httpResult.statusCode;
    const finalIsHttps = httpResult.finalUrl.startsWith('https:');
    headerAudit = analyseHeaders(httpResult.headers, finalIsHttps, vulnerabilities);
  }

  const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  vulnerabilities.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    targetUrl: url.toString(),
    reachable,
    statusCode,
    ...computeScore(vulnerabilities),
    ...transport,
    headerAudit,
    dnsAudit,
    portAudit,
    vulnerabilities,
    responseTimeMs: Date.now() - startedAt,
    scanDate: new Date(),
  };
};
