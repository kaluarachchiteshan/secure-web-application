import * as authService from '../services/auth.service.js';
import User from '../models/User.js';
import { env } from '../config/env.js';

export const register = async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json({ success: true, message: 'Account created', ...result });
};

export const login = async (req, res) => {
  const result = await authService.login(req.body);
  res.json({ success: true, message: 'Signed in', ...result });
};

export const getProfile = (req, res) => {
  res.json({ success: true, user: req.user.toJSON() });
};

export const updateProfile = async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { name: String(req.body.name) }, { returnDocument: 'after', runValidators: true });
  res.json({ success: true, message: 'Profile updated', user: user.toJSON() });
};

export const changePassword = async (req, res) => {
  const result = await authService.changePassword(req.user._id, req.body);
  res.json({ success: true, message: 'Password changed. Other sessions have been signed out.', ...result });
};

export const forgotPassword = async (req, res) => {
  const token = await authService.requestPasswordReset(req.body.email);
  res.json({
    success: true,
    message: 'If an account exists for that e-mail, password reset instructions have been sent.',
    // There is no mail transport; expose the token outside production so the flow can be completed.
    ...(token && !env.isProduction && { devResetToken: token }),
  });
};

export const resetPassword = async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({ success: true, message: 'Password has been reset. Please sign in with your new password.' });
};

export const logoutAll = async (req, res) => {
  await authService.logoutEverywhere(req.user._id);
  res.json({ success: true, message: 'Signed out of all sessions' });
};

export const generateApiKey = async (req, res) => {
  const key = await authService.generateApiKey(req.user._id);
  res.status(201).json({
    success: true,
    message: 'API key generated. Copy it now - it will not be shown again.',
    ...key,
  });
};

export const revokeApiKey = async (req, res) => {
  await authService.revokeApiKey(req.user._id);
  res.json({ success: true, message: 'API key revoked' });
};
