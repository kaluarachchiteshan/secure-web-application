/**
 * Catalogue of every finding the scanner can raise. Keeping the copy in one
 * place gives consistent IDs (used for alert de-duplication and remediation
 * look-ups) and consistent wording in the UI and reports.
 */
export const FINDINGS = {
  'https-disabled': {
    name: 'Unencrypted HTTP Protocol Used',
    category: 'transport',
    severity: 'Critical',
    description:
      'The website is served over plain HTTP, exposing traffic to eavesdropping and man-in-the-middle (MITM) attacks.',
    recommendation: 'Serve all traffic over HTTPS and permanently redirect (301) every HTTP request to HTTPS.',
  },
  'https-unreachable': {
    name: 'HTTPS Connection Failed',
    category: 'transport',
    severity: 'Critical',
    description: 'A TLS connection to the host could not be established.',
    recommendation: 'Make sure the web server listens on port 443 with a valid certificate chain.',
  },
  'ssl-invalid': {
    name: 'Invalid or Untrusted SSL Certificate',
    category: 'transport',
    severity: 'Critical',
    description: 'The certificate is expired, self-signed, issued for another host or not trusted by public browsers.',
    recommendation: "Install a certificate from a trusted CA (e.g. Let's Encrypt) that matches the hostname.",
  },
  'ssl-expiring': {
    name: 'SSL Certificate Expiring Soon',
    category: 'transport',
    severity: 'High',
    description: 'The certificate expires in less than 15 days.',
    recommendation: 'Renew the certificate now and automate renewals (e.g. certbot / ACME).',
  },
  'tls-legacy': {
    name: 'Legacy TLS Protocol Negotiated',
    category: 'transport',
    severity: 'High',
    description: 'The server negotiated TLS 1.0/1.1, which are deprecated and vulnerable to downgrade attacks.',
    recommendation: 'Disable TLS 1.0 and 1.1; allow only TLS 1.2 and TLS 1.3.',
  },
  'http-no-redirect': {
    name: 'HTTP Not Redirected to HTTPS',
    category: 'transport',
    severity: 'Medium',
    description: 'The plain-HTTP endpoint serves content instead of redirecting visitors to HTTPS.',
    recommendation: 'Add a permanent 301 redirect from http:// to https:// for every path.',
  },
  'site-unreachable': {
    name: 'Website Unreachable',
    category: 'availability',
    severity: 'High',
    description: 'The scanner could not retrieve an HTTP response from the website.',
    recommendation: 'Check that the server is online, DNS is correct and firewalls allow inbound web traffic.',
  },
  'header-hsts': {
    name: 'Missing HSTS (Strict-Transport-Security) Header',
    category: 'headers',
    severity: 'High',
    description: 'Without HSTS, browsers may be downgraded to insecure HTTP by an attacker.',
    recommendation: 'Send "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload".',
  },
  'header-csp': {
    name: 'Missing Content-Security-Policy (CSP) Header',
    category: 'headers',
    severity: 'High',
    description: 'No CSP header was found, increasing the impact of Cross-Site Scripting (XSS) and data injection.',
    recommendation: 'Define a restrictive Content-Security-Policy that whitelists trusted script, style and frame sources.',
  },
  'header-xfo': {
    name: 'Missing X-Frame-Options Header',
    category: 'headers',
    severity: 'Medium',
    description: 'The page can be embedded in a third-party <iframe>, enabling clickjacking attacks.',
    recommendation: 'Send "X-Frame-Options: DENY" (or use the CSP frame-ancestors directive).',
  },
  'header-xcto': {
    name: 'Missing X-Content-Type-Options Header',
    category: 'headers',
    severity: 'Medium',
    description: 'Browsers may MIME-sniff responses, which can lead to script execution from uploaded content.',
    recommendation: 'Send "X-Content-Type-Options: nosniff" on every response.',
  },
  'header-referrer': {
    name: 'Missing Referrer-Policy Header',
    category: 'headers',
    severity: 'Low',
    description: 'Full URLs (including sensitive query parameters) may leak to third parties via the Referer header.',
    recommendation: 'Send "Referrer-Policy: strict-origin-when-cross-origin" or "no-referrer".',
  },
  'header-permissions': {
    name: 'Missing Permissions-Policy Header',
    category: 'headers',
    severity: 'Low',
    description: 'Powerful browser features (camera, geolocation, microphone) are not explicitly restricted.',
    recommendation: 'Send a Permissions-Policy header, e.g. "camera=(), microphone=(), geolocation=()".',
  },
  'server-disclosure': {
    name: 'Server & Technology Information Exposure',
    category: 'headers',
    severity: 'Low',
    description: 'Response headers reveal server software and/or framework versions, helping attackers fingerprint the stack.',
    recommendation: 'Remove or mask the Server and X-Powered-By headers.',
  },
  'cookie-insecure': {
    name: 'Cookies Missing Secure / HttpOnly / SameSite Flags',
    category: 'headers',
    severity: 'Medium',
    description: 'One or more cookies are set without Secure, HttpOnly or SameSite attributes.',
    recommendation: 'Set cookies with "Secure; HttpOnly; SameSite=Lax" (or Strict) wherever possible.',
  },
  'dns-spf': {
    name: 'Missing SPF (Sender Policy Framework) Record',
    category: 'dns',
    severity: 'Medium',
    description: 'No SPF record was found, so attackers can more easily spoof e-mail from this domain.',
    recommendation: 'Publish a TXT record such as "v=spf1 include:<your-mail-provider> -all".',
  },
  'dns-dmarc': {
    name: 'Missing DMARC (Domain-based Message Authentication) Policy',
    category: 'dns',
    severity: 'Medium',
    description: 'No DMARC policy was found, so receiving mail servers cannot reject spoofed messages.',
    recommendation: 'Publish a TXT record at _dmarc.<domain> such as "v=DMARC1; p=quarantine; rua=mailto:dmarc@<domain>".',
  },
};

/** Builds a vulnerability entry, optionally overriding parts of the catalogue text. */
export const finding = (id, overrides = {}) => {
  const base = FINDINGS[id];
  if (!base) throw new Error(`Unknown finding id: ${id}`);
  return { id, ...base, ...overrides };
};
