import Website from '../models/Website.js';
import ScanResult from '../models/ScanResult.js';
import Alert from '../models/Alert.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, paginate } from '../utils/helpers.js';
import { ownerFilter } from '../middleware/auth.js';
import { gradeFor } from '../services/scanner/scoring.js';

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name: { websiteName: 1 },
  score: { lastSecurityScore: -1 },
  lastScanned: { lastScannedAt: -1 },
};

/** Loads a website the current user may access, or throws 404 (never leaks existence). */
export const findAccessibleWebsite = async (req, id) => {
  const website = await Website.findOne(ownerFilter(req, { _id: id }));
  if (!website) throw ApiError.notFound('Website not found');
  return website;
};

export const listWebsites = async (req, res) => {
  const { page, limit, search, risk, sort } = req.query;
  const filter = { userId: req.user._id };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ websiteName: pattern }, { websiteURL: pattern }];
  }
  if (risk) filter.lastRiskLevel = String(risk);

  const [total, websites] = await Promise.all([
    Website.countDocuments(filter),
    Website.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  res.json({ success: true, websites, ...paginate({ page, limit, total }) });
};

export const getWebsite = async (req, res) => {
  const website = await findAccessibleWebsite(req, req.params.id);
  res.json({ success: true, website });
};

export const createWebsite = async (req, res) => {
  const website = await Website.create({ ...req.body, userId: req.user._id });
  res.status(201).json({ success: true, message: 'Website added to monitoring', website });
};

export const updateWebsite = async (req, res) => {
  const website = await findAccessibleWebsite(req, req.params.id);
  website.set(req.body);
  await website.save();
  res.json({ success: true, message: 'Website updated', website });
};

export const deleteWebsite = async (req, res) => {
  const website = await findAccessibleWebsite(req, req.params.id);
  await Promise.all([
    ScanResult.deleteMany({ websiteId: website._id }),
    Alert.deleteMany({ websiteId: website._id }),
    website.deleteOne(),
  ]);
  res.json({ success: true, message: 'Website and its scan history were deleted' });
};

const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

/** Public, embeddable SVG security badge. Reveals only the score of an existing website. */
export const getBadge = async (req, res) => {
  const website = await Website.findById(req.params.id).select('lastSecurityScore').lean();
  const score = website?.lastSecurityScore;
  const hasScore = typeof score === 'number';

  let color = '#64748b';
  if (hasScore) {
    if (score < 40) color = '#ef4444';
    else if (score < 65) color = '#f97316';
    else if (score < 85) color = '#eab308';
    else color = '#10b981';
  }
  const label = hasScore ? `${score}/100 · ${gradeFor(score)}` : 'not scanned';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="28" role="img" aria-label="SecureWeb: ${escapeXml(label)}">
  <title>SecureWeb: ${escapeXml(label)}</title>
  <rect width="200" height="28" rx="5" fill="#0f172a"/>
  <text x="12" y="18" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" fill="#22d3ee">SECUREWEB</text>
  <rect x="88" y="4" width="108" height="20" rx="4" fill="${color}"/>
  <text x="142" y="18" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">${escapeXml(label)}</text>
</svg>`;

  res.set({
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=300',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
  });
  res.status(website ? 200 : 404).send(svg);
};
