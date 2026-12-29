import mongoose from 'mongoose';
import { SCAN_INTERVALS, SEVERITIES } from '../utils/constants.js';

const websiteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    websiteName: { type: String, required: true, trim: true, maxlength: 100 },
    websiteURL: { type: String, required: true, trim: true, maxlength: 2048 },
    description: { type: String, default: '', maxlength: 500 },
    scanInterval: { type: String, enum: Object.keys(SCAN_INTERVALS), default: 'daily' },

    lastScannedAt: { type: Date, default: null },
    lastSecurityScore: { type: Number, default: null, min: 0, max: 100 },
    lastRiskLevel: { type: String, enum: [...SEVERITIES, null], default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

websiteSchema.index({ userId: 1, websiteURL: 1 }, { unique: true });
websiteSchema.index({ scanInterval: 1, lastScannedAt: 1 });

const Website = mongoose.models.Website || mongoose.model('Website', websiteSchema);
export default Website;
