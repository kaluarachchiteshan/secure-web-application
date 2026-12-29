import PDFDocument from 'pdfkit';
import { countBySeverity } from './scanner/scoring.js';

const COLORS = {
  ink: '#0f172a',
  muted: '#64748b',
  body: '#334155',
  accent: '#0891b2',
  pass: '#16a34a',
  fail: '#dc2626',
  border: '#e2e8f0',
  severity: { Critical: '#dc2626', High: '#ea580c', Medium: '#ca8a04', Low: '#2563eb' },
};

const scoreColor = (score) => {
  if (score < 40) return '#dc2626';
  if (score < 65) return '#ea580c';
  if (score < 85) return '#ca8a04';
  return '#16a34a';
};

export const reportFileName = (website, ext) => {
  const safe = website.websiteName.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60) || 'website';
  const date = new Date().toISOString().slice(0, 10);
  return `SecureWeb-Audit-${safe}-${date}.${ext}`;
};

const sectionTitle = (doc, text) => {
  doc.moveDown(1).font('Helvetica-Bold').fontSize(13).fillColor(COLORS.ink).text(text);
  doc.moveDown(0.4).font('Helvetica').fontSize(10).fillColor(COLORS.body);
};

const checkLine = (doc, label, ok, okText = 'PASS', failText = 'MISSING') => {
  doc.font('Helvetica').fillColor(COLORS.body).text(`${label}: `, { continued: true });
  doc.font('Helvetica-Bold').fillColor(ok ? COLORS.pass : COLORS.fail).text(ok ? okText : failText);
};

/** Streams a PDF audit report for a website's scan to the response. */
export const streamPdfReport = (website, scan, res) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true, info: { Title: 'SecureWeb Security Audit' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${reportFileName(website, 'pdf')}"`);
  doc.pipe(res);

  const pageWidth = doc.page.width;
  doc.rect(0, 0, pageWidth, 8).fill(COLORS.ink);
  doc.rect(0, 8, pageWidth, 3).fill(COLORS.accent);

  doc.moveDown(1).font('Helvetica-Bold').fontSize(20).fillColor(COLORS.ink).text('Security Audit Report', 50, 40);
  doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted).text(`Generated ${new Date().toUTCString()} by SecureWeb`);

  // Summary box
  const boxY = 90;
  doc.roundedRect(50, boxY, pageWidth - 100, 80, 6).fillAndStroke('#f8fafc', COLORS.border);
  doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(12).text(website.websiteName, 65, boxY + 14, { width: 300 });
  doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted).text(website.websiteURL, 65, boxY + 32, { width: 300 });
  doc.text(`Scanned: ${new Date(scan.scanDate).toUTCString()}`, 65, boxY + 46, { width: 300 });
  doc.text(`Response time: ${scan.responseTimeMs} ms  |  Trigger: ${scan.trigger || 'manual'}`, 65, boxY + 58, { width: 300 });

  const badgeX = pageWidth - 50 - 140;
  doc.roundedRect(badgeX, boxY + 10, 125, 60, 6).fill(scoreColor(scan.securityScore));
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(22).text(`${scan.securityScore}/100`, badgeX, boxY + 18, { width: 125, align: 'center' });
  doc.font('Helvetica').fontSize(9).text(`Grade ${scan.grade}  |  ${scan.riskLevel} risk`, badgeX, boxY + 48, { width: 125, align: 'center' });

  doc.x = 50;
  doc.y = boxY + 95;

  const counts = countBySeverity(scan.vulnerabilities);
  sectionTitle(doc, '1. Executive Summary');
  doc.text(
    `The scan identified ${scan.vulnerabilities.length} finding(s): ${counts.Critical} critical, ${counts.High} high, ${counts.Medium} medium and ${counts.Low} low severity.`
  );
  checkLine(doc, 'Website reachable', scan.reachable, 'YES', 'NO');
  checkLine(doc, 'HTTPS enabled', scan.httpsEnabled, 'YES', 'NO');
  if (scan.httpsRedirect !== null && scan.httpsRedirect !== undefined) {
    checkLine(doc, 'HTTP redirects to HTTPS', scan.httpsRedirect, 'YES', 'NO');
  }
  doc.fillColor(COLORS.body).text(
    `Certificate: ${scan.sslDetails?.issuer || 'N/A'} — valid to ${scan.sslDetails?.validTo || 'N/A'} (${scan.sslDetails?.daysRemaining ?? 0} days remaining) ${scan.sslDetails?.protocol ? `— ${scan.sslDetails.protocol}` : ''}`
  );

  sectionTitle(doc, '2. HTTP Security Headers');
  const h = scan.headerAudit || {};
  checkLine(doc, 'Strict-Transport-Security (HSTS)', h.hsts);
  checkLine(doc, 'Content-Security-Policy', h.csp);
  checkLine(doc, 'X-Frame-Options / frame-ancestors', h.xFrameOptions);
  checkLine(doc, 'X-Content-Type-Options', h.xContentTypeOptions);
  checkLine(doc, 'Referrer-Policy', h.referrerPolicy);
  checkLine(doc, 'Permissions-Policy', h.permissionsPolicy);
  doc.fillColor(COLORS.body).text(`Server banner: ${h.serverExposure || 'None'}`);

  sectionTitle(doc, '3. DNS & E-mail Security');
  const d = scan.dnsAudit || {};
  checkLine(doc, 'SPF record', d.hasSpf, 'CONFIGURED');
  checkLine(doc, 'DMARC policy', d.hasDmarc, 'CONFIGURED');
  doc.fillColor(COLORS.body).text(`MX records: ${d.mxRecords?.length ? d.mxRecords.join(', ') : 'None'}`);

  sectionTitle(doc, '4. Network Exposure');
  const p = scan.portAudit || {};
  if (p.skipped) {
    doc.text('Port probing was not performed for this scan.');
  } else {
    doc.text(`Probed ${p.scannedPortsCount} common service ports.`);
    doc.text(`Open ports: ${p.openPorts?.length ? p.openPorts.map((o) => `${o.port}/${o.service}`).join(', ') : 'none detected'}`);
  }

  sectionTitle(doc, '5. Findings & Remediation');
  if (scan.vulnerabilities.length === 0) {
    doc.fillColor(COLORS.pass).text('No vulnerabilities detected. Keep monitoring to maintain this posture.');
  }
  scan.vulnerabilities.forEach((v, i) => {
    if (doc.y > doc.page.height - 140) doc.addPage();
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(COLORS.ink).text(`${i + 1}. ${v.name}  `, { continued: true });
    doc.fillColor(COLORS.severity[v.severity] || COLORS.muted).text(`[${v.severity.toUpperCase()}]`);
    doc.font('Helvetica').fontSize(9.5).fillColor(COLORS.body).text(v.description, { indent: 14 });
    doc.fillColor(COLORS.accent).text(`Fix: ${v.recommendation}`, { indent: 14 });
  });

  // Footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.font('Helvetica').fontSize(8).fillColor(COLORS.muted).text(
      `SecureWeb — Confidential  |  Page ${i + 1} of ${range.count}`,
      50,
      doc.page.height - 40,
      { width: pageWidth - 100, align: 'center', lineBreak: false }
    );
  }

  doc.end();
};

/** Escapes a value for CSV and neutralises spreadsheet formula injection. */
export const csvCell = (value) => {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const csvRow = (cells) => cells.map(csvCell).join(',');

export const buildCsvReport = (website, scans) => {
  const lines = [
    csvRow(['Website', 'URL', 'Scan Date', 'Score', 'Grade', 'Risk', 'HTTPS', 'SPF', 'DMARC', 'Findings']),
    ...scans.map((s) =>
      csvRow([
        website.websiteName,
        website.websiteURL,
        new Date(s.scanDate).toISOString(),
        s.securityScore,
        s.grade,
        s.riskLevel,
        s.httpsEnabled,
        s.dnsAudit?.hasSpf,
        s.dnsAudit?.hasDmarc,
        s.vulnerabilities.length,
      ])
    ),
    '',
    csvRow(['Latest Scan Findings']),
    csvRow(['ID', 'Name', 'Severity', 'Category', 'Description', 'Recommendation']),
    ...(scans[0]?.vulnerabilities || []).map((v) =>
      csvRow([v.id, v.name, v.severity, v.category, v.description, v.recommendation])
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
};
