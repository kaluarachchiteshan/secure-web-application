import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { randomToken, sha256 } from '../utils/helpers.js';
import { LOGIN_LOCK_MS, LOGIN_MAX_ATTEMPTS, PASSWORD_RESET_TTL_MS } from '../utils/constants.js';

export const signAccessToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role, tv: user.tokenVersion }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'secureweb',
    audience: 'secureweb-client',
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_SECRET, { issuer: 'secureweb', audience: 'secureweb-client' });

export const authResponse = (user) => ({ user: user.toJSON(), token: signAccessToken(user) });

export const register = async ({ name, email, password }) => {
  if (await User.exists({ email: String(email) })) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ name, email, password, role: 'user' });
  return authResponse(user);
};

export const login = async ({ email, password }) => {
  const user = await User.findOne({ email: String(email) }).select('+password +failedLoginAttempts +lockUntil');
  const invalid = ApiError.unauthorized('Invalid email or password');

  if (!user) throw invalid;
  if (user.isLocked()) {
    const minutes = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60_000);
    throw new ApiError(423, `Account temporarily locked after repeated failed logins. Try again in ${minutes} minute(s).`);
  }

  if (!(await user.matchPassword(password))) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= LOGIN_MAX_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + LOGIN_LOCK_MS);
      user.failedLoginAttempts = 0;
      logger.warn({ userId: user._id }, 'Account locked after failed login attempts');
    }
    await user.save();
    throw invalid;
  }

  user.set({ failedLoginAttempts: 0, lockUntil: null, lastLoginAt: new Date() });
  await user.save();
  return authResponse(user);
};

export const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) throw ApiError.notFound('User not found');
  if (!(await user.matchPassword(currentPassword))) throw ApiError.badRequest('Current password is incorrect');

  user.password = newPassword;
  user.tokenVersion += 1; // sign out every other session
  await user.save();
  return authResponse(user);
};

/**
 * Starts a password reset. Always succeeds from the caller's point of view to
 * avoid leaking which e-mail addresses are registered. Returns the raw token
 * so a mailer (or, in development, the API response) can deliver it.
 */
export const requestPasswordReset = async (email) => {
  const user = await User.findOne({ email: String(email) });
  if (!user) return null;

  const token = randomToken(32);
  user.passwordResetTokenHash = sha256(token);
  user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
  await user.save();

  // No mail transport is configured in this project: log the link for operators.
  logger.info({ userId: user._id }, 'Password reset requested');
  return token;
};

export const resetPassword = async ({ token, newPassword }) => {
  const user = await User.findOne({
    passwordResetTokenHash: sha256(token),
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpires');

  if (!user) throw ApiError.badRequest('Password reset link is invalid or has expired');

  user.password = newPassword;
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  user.tokenVersion += 1;
  await user.save();
};

export const logoutEverywhere = async (userId) => {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
};

export const generateApiKey = async (userId) => {
  const rawKey = `sw_${randomToken(32)}`;
  const user = await User.findByIdAndUpdate(
    userId,
    {
      apiKeyHash: sha256(rawKey),
      apiKeyPrefix: rawKey.slice(0, 10),
      apiKeyCreatedAt: new Date(),
      apiKeyLastUsedAt: null,
    },
    { returnDocument: 'after' }
  );
  if (!user) throw ApiError.notFound('User not found');
  return { apiKey: rawKey, prefix: user.apiKeyPrefix, createdAt: user.apiKeyCreatedAt };
};

export const revokeApiKey = (userId) =>
  User.updateOne(
    { _id: userId },
    { apiKeyHash: null, apiKeyPrefix: null, apiKeyCreatedAt: null, apiKeyLastUsedAt: null }
  );

export const findUserByApiKey = async (rawKey) => {
  if (!rawKey?.startsWith('sw_')) return null;
  const user = await User.findOne({ apiKeyHash: sha256(rawKey) });
  if (user) {
    // Fire-and-forget usage tracking.
    User.updateOne({ _id: user._id }, { apiKeyLastUsedAt: new Date() }).catch(() => {});
  }
  return user;
};

/** Creates the bootstrap admin from ADMIN_EMAIL / ADMIN_PASSWORD if no admin exists yet. */
export const ensureBootstrapAdmin = async () => {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  if (await User.exists({ role: 'admin' })) return;

  const existing = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
  } else {
    await User.create({ name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, role: 'admin' });
  }
  logger.info({ email: env.ADMIN_EMAIL }, 'Bootstrap admin account ensured');
};
