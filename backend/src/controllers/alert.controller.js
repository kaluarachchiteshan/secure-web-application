import Alert from '../models/Alert.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate } from '../utils/helpers.js';
import { ownerFilter } from '../middleware/auth.js';

export const listAlerts = async (req, res) => {
  const { page, limit, severity, status, websiteId } = req.query;
  const filter = { userId: req.user._id };
  if (severity) filter.severity = String(severity);
  if (status) filter.status = String(status);
  if (websiteId) filter.websiteId = String(websiteId);

  const [total, alerts, counts] = await Promise.all([
    Alert.countDocuments(filter),
    Alert.find(filter)
      .sort({ status: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('websiteId', 'websiteName websiteURL'),
    Alert.aggregate([{ $match: { userId: req.user._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const summary = { active: 0, resolved: 0, dismissed: 0 };
  counts.forEach((c) => {
    summary[c._id] = c.count;
  });

  res.json({ success: true, alerts, summary, ...paginate({ page, limit, total }) });
};

export const updateAlertStatus = async (req, res) => {
  const alert = await Alert.findOne(ownerFilter(req, { _id: req.params.id }));
  if (!alert) throw ApiError.notFound('Alert not found');

  alert.status = req.body.status;
  alert.resolvedAt = req.body.status === 'active' ? null : new Date();
  alert.autoResolved = false;
  await alert.save();
  res.json({ success: true, message: `Alert marked as ${alert.status}`, alert });
};

export const bulkUpdateAlerts = async (req, res) => {
  const filter = { userId: req.user._id, status: 'active' };
  if (req.body.ids) filter._id = { $in: req.body.ids };
  const result = await Alert.updateMany(filter, {
    $set: { status: req.body.status, resolvedAt: new Date(), autoResolved: false },
  });
  res.json({ success: true, message: `${result.modifiedCount} alert(s) updated`, modified: result.modifiedCount });
};

export const deleteAlert = async (req, res) => {
  const result = await Alert.deleteOne(ownerFilter(req, { _id: req.params.id }));
  if (result.deletedCount === 0) throw ApiError.notFound('Alert not found');
  res.json({ success: true, message: 'Alert deleted' });
};
