import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import net from 'node:net';
import dns from 'node:dns';
import { assertPublicHost, guardedLookup } from './targetGuard.js';

const USER_AGENT = 'SecureWebScanner/2.0 (+https://github.com/kaluarachchiteshan/secure-web-application)';
const TIMEOUT_MS = 8000;

export const COMMON_PORTS = Object.freeze([
  { port: 21, service: 'FTP', risk: 'High' },
  { port: 22, service: 'SSH', risk: 'Medium' },
  { port: 80, service: 'HTTP', risk: 'Low' },
  { port: 443, service: 'HTTPS', risk: 'Low' },
  { port: 3306, service: 'MySQL', risk: 'Critical' },
  { port: 5432, service: 'PostgreSQL', risk: 'Critical' },
  { port: 27017, service: 'MongoDB', risk: 'Critical' },
  { port: 6379, service: 'Redis', risk: 'High' },
  { port: 8080, service: 'HTTP-Alt', risk: 'Medium' },
  { port: 8443, service: 'HTTPS-Alt', risk: 'Medium' },
]);

/** Opens a TLS connection and returns certificate + protocol details. */
export const inspectTls = (hostname, port = 443) =>
  new Promise((resolve, reject) => {
    const socket = tls.connect({
      host: hostname,
      port,
      servername: net.isIP(hostname) ? undefined : hostname,
      rejectUnauthorized: false, // we want to inspect invalid certificates too
      lookup: guardedLookup,
      timeout: TIMEOUT_MS,
    });

    socket.once('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      const protocol = socket.getProtocol() || '';
      const authorized = socket.authorized;
      const authorizationError = socket.authorizationError ? String(socket.authorizationError) : null;
      socket.end();

      if (!cert || Object.keys(cert).length === 0) {
        return resolve({ valid: false, daysRemaining: 0, issuer: 'Unknown', validTo: '', protocol, authorizationError });
      }

      const validTo = new Date(cert.valid_to);
      const daysRemaining = Math.max(0, Math.floor((validTo.getTime() - Date.now()) / 86_400_000));
      return resolve({
        valid: authorized && daysRemaining > 0,
        daysRemaining,
        issuer: cert.issuer?.O || cert.issuer?.CN || 'Unknown',
        validTo: Number.isNaN(validTo.getTime()) ? '' : validTo.toISOString().slice(0, 10),
        protocol,
        authorizationError,
      });
    });

    socket.once('timeout', () => {
      socket.destroy();
      reject(new Error('TLS handshake timed out'));
    });
    socket.once('error', reject);
  });

/** Performs a single GET request and resolves with status + headers (body is discarded). */
const requestOnce = (url) =>
  new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(
      url,
      {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*' },
        lookup: guardedLookup,
        rejectUnauthorized: false,
        timeout: TIMEOUT_MS,
      },
      (res) => {
        resolve({ statusCode: res.statusCode, headers: res.headers });
        res.destroy();
      }
    );
    req.once('timeout', () => req.destroy(new Error('HTTP request timed out')));
    req.once('error', reject);
    req.end();
  });

/** Fetches response headers, following up to `maxRedirects` validated redirects. */
export const fetchHeaders = async (targetUrl, { maxRedirects = 5 } = {}) => {
  let url = new URL(targetUrl);
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const res = await requestOnce(url);
    const location = res.headers.location;
    if (res.statusCode >= 300 && res.statusCode < 400 && location) {
      const next = new URL(location, url);
      if (!['http:', 'https:'].includes(next.protocol)) break;
      await assertPublicHost(next.hostname);
      url = next;
      continue;
    }
    return { ...res, finalUrl: url.toString() };
  }
  throw new Error('Too many redirects');
};

/**
 * Checks whether the plain-HTTP origin redirects to HTTPS.
 * Returns true/false, or null if port 80 is not reachable at all.
 */
export const checkHttpsRedirect = async (hostname) => {
  try {
    const res = await requestOnce(new URL(`http://${hostname}/`));
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      return new URL(res.headers.location, `http://${hostname}/`).protocol === 'https:';
    }
    return false;
  } catch {
    return null;
  }
};

/** Looks up SPF, DMARC and MX records for the registrable part of a hostname. */
export const inspectDns = async (hostname) => {
  const domain = hostname.replace(/^www\./i, '');
  const resolveTxt = (name) =>
    dns.promises
      .resolveTxt(name)
      .then((records) => records.map((r) => r.join('')))
      .catch(() => []);

  const [txt, dmarcTxt, mx] = await Promise.all([
    resolveTxt(domain),
    resolveTxt(`_dmarc.${domain}`),
    dns.promises.resolveMx(domain).catch(() => []),
  ]);

  const spf = txt.find((r) => r.toLowerCase().startsWith('v=spf1')) || '';
  const dmarc = dmarcTxt.find((r) => r.toLowerCase().startsWith('v=dmarc1')) || '';

  return {
    domain,
    hasSpf: Boolean(spf),
    spfRecord: spf,
    hasDmarc: Boolean(dmarc),
    dmarcRecord: dmarc,
    mxRecords: mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange),
  };
};

/** TCP connect probe against a short list of commonly exposed service ports. */
export const probePorts = async (hostname, ports = COMMON_PORTS, timeoutMs = 1500) => {
  const results = await Promise.all(
    ports.map(
      (item) =>
        new Promise((resolve) => {
          const socket = net.connect({ host: hostname, port: item.port, lookup: guardedLookup });
          const done = (open) => {
            socket.destroy();
            resolve(open ? item : null);
          };
          socket.setTimeout(timeoutMs);
          socket.once('connect', () => done(true));
          socket.once('timeout', () => done(false));
          socket.once('error', () => done(false));
        })
    )
  );
  return results.filter(Boolean);
};
