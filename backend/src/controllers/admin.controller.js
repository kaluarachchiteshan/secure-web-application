import mongoose from 'mongoose';
import { Alert, ScanResult, User, Website } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex, paginate } from '../utils/helpers.js';
import { getSchedulerStatus } from '../services/scheduler.js';

export const getAnalytics = async (_req, res) => {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const [totalUsers, totalAdmins, totalWebsites, totalScans, activeAlertsCount, recentUsers, recentWebsites, riskBreakdown, scansPerDay] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      Website.countDocuments(),
      ScanResult.countDocuments(),
      Alert.countDocuments({ status: 'active' }),
      User.find().sort({ createdAt: -1 }).limit(5),
      Website.find().sort({ createdAt: -1 }).limit(5).populate('userId', 'name email'),
      Website.aggregate([{ $group: { _id: '$lastRiskLevel', count: { $sum: 1 } } }]),
      ScanResult.aggregate([
        { $match: { scanDate: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$scanDate' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

  res.json({
    success: true,
    analytics: {
      totalUsers,
      totalAdmins,
      totalWebsites,
      totalScans,
      activeAlertsCount,
      recentUsers,
      recentWebsites,
      riskBreakdown: Object.fromEntries(riskBreakdown.map((r) => [r._id ?? 'Unscanned', r.count])),
      scansPerDay: scansPerDay.map((d) => ({ date: d._id, count: d.count })),
      system: {
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        scheduler: getSchedulerStatus(),
      },
    },
  });
};

export const listUsers = async (req, res) => {
  const { page, limit, search } = req.query;
  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [total, users, siteCounts] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Website.aggregate([{ $group: { _id: '$userId', count: { $sum: 1 } } }]),
  ]);
  const counts = new Map(siteCounts.map((c) => [String(c._id), c.count]));

  res.json({
    success: true,
    users: users.map((u) => ({ ...u.toJSON(), websiteCount: counts.get(String(u._id)) || 0 })),
    ...paginate({ page, limit, total }),
  });
};

export const updateUserRole = async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    throw ApiError.badRequest('You cannot change your own role');
  }
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  if (user.role === 'admin' && req.body.role !== 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) {
    throw ApiError.badRequest('At least one administrator is required');
  }

  user.role = req.body.role;
  user.tokenVersion += 1; // force re-login so the new role takes effect everywhere
  await user.save();
  res.json({ success: true, message: `Role updated to ${user.role}`, user });
};

export const deleteUser = async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    throw ApiError.badRequest('You cannot delete your own account from the admin panel');
  }
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  await Promise.all([
    Website.deleteMany({ userId: user._id }),
    ScanResult.deleteMany({ userId: user._id }),
    Alert.deleteMany({ userId: user._id }),
    user.deleteOne(),
  ]);
  res.json({ success: true, message: 'User and all associated data deleted' });
};

export const listAllWebsites = async (req, res) => {
  const { page, limit, search } = req.query;
  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ websiteName: pattern }, { websiteURL: pattern }];
  }
  const [total, websites] = await Promise.all([
    Website.countDocuments(filter),
    Website.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('userId', 'name email'),
  ]);
  res.json({ success: true, websites, ...paginate({ page, limit, total }) });
};
