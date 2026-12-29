import mongoose from 'mongoose';
import { ALERT_STATUSES, ALERT_TYPES, SEVERITIES } from '../utils/constants.js';

const alertSchema = new mongoose.Schema(
  {
    websiteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Website', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    alertType: { type: String, required: true, enum: Object.values(ALERT_TYPES) },
    severity: { type: String, enum: SEVERITIES, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ALERT_STATUSES, default: 'active' },

    /** How many consecutive scans raised this alert, and when it was last seen. */
    occurrences: { type: Number, default: 1 },
    lastSeenAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    autoResolved: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

alertSchema.index({ userId: 1, status: 1, createdAt: -1 });
alertSchema.index({ websiteId: 1, alertType: 1, status: 1 });

const Alert = mongoose.models.Alert || mongoose.model('Alert', alertSchema);
export default Alert;
