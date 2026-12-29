import mongoose from 'mongoose';
import { SEVERITIES } from '../utils/constants.js';

const vulnerabilitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, default: 'general' },
    severity: { type: String, enum: SEVERITIES, required: true },
    description: { type: String, required: true },
    recommendation: { type: String, required: true },
  },
  { _id: false }
);

const scanResultSchema = new mongoose.Schema(
  {
    websiteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Website', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trigger: { type: String, enum: ['manual', 'scheduled', 'api'], default: 'manual' },

    targetUrl: { type: String, required: true },
    reachable: { type: Boolean, default: true },
    statusCode: { type: Number, default: null },
    securityScore: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String, required: true },
    riskLevel: { type: String, enum: SEVERITIES, required: true },
    httpsEnabled: { type: Boolean, default: false },
    httpsRedirect: { type: Boolean, default: null },

    sslDetails: {
      valid: { type: Boolean, default: false },
      daysRemaining: { type: Number, default: 0 },
      issuer: { type: String, default: 'Unknown' },
      validTo: { type: String, default: '' },
      protocol: { type: String, default: '' },
    },
    headerAudit: {
      csp: { type: Boolean, default: false },
      xFrameOptions: { type: Boolean, default: false },
      xContentTypeOptions: { type: Boolean, default: false },
      hsts: { type: Boolean, default: false },
      referrerPolicy: { type: Boolean, default: false },
      permissionsPolicy: { type: Boolean, default: false },
      serverExposure: { type: String, default: 'None' },
      insecureCookies: [{ type: String }],
    },
    dnsAudit: {
      hasSpf: { type: Boolean, default: false },
      spfRecord: { type: String, default: '' },
      hasDmarc: { type: Boolean, default: false },
      dmarcRecord: { type: String, default: '' },
      mxRecords: [{ type: String }],
    },
    portAudit: {
      skipped: { type: Boolean, default: false },
      scannedPortsCount: { type: Number, default: 0 },
      openPorts: [{ _id: false, port: Number, service: String, risk: String }],
    },
    vulnerabilities: [vulnerabilitySchema],
    scanDate: { type: Date, default: Date.now },
    responseTimeMs: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

scanResultSchema.index({ websiteId: 1, scanDate: -1 });
scanResultSchema.index({ userId: 1, scanDate: -1 });

const ScanResult = mongoose.models.ScanResult || mongoose.model('ScanResult', scanResultSchema);
export default ScanResult;
