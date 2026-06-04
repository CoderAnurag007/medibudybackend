import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  persistRefreshToken,
  revokeRefreshToken,
  sessionPayload,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from './token.service.js';

export async function registerUser({ name, email, password, role }) {
  const exists = await User.findOne({ email: email.toLowerCase() }).lean();
  if (exists) throw ApiError.conflict('Email already registered');

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    role,
  });

  return issueTokens(user);
}

export async function loginUser({ email, password, role }) {
  const normalizedEmail = email?.toLowerCase?.()?.trim();
  if (!normalizedEmail || !password) {
    throw ApiError.badRequest('Email and password are required');
  }

  const user = await User.findOne({ email: normalizedEmail })
    .select({ passwordHash: 1, email: 1, name: 1, role: 1, isActive: 1 })
    .lean();

  if (!user?.passwordHash) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const valid = await bcrypt.compare(String(password), user.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (role && user.role !== role) {
    throw ApiError.unauthorized('Role does not match this account');
  }
  if (!user.isActive) throw ApiError.forbidden('Account is deactivated');

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  return issueTokens(user);
}

async function issueTokens(user) {
  const id = user._id ?? user.id;
  const profile = { id, email: user.email, name: user.name, role: user.role };
  const accessToken = signAccessToken(profile);
  const refreshToken = signRefreshToken(profile);
  await persistRefreshToken(id, refreshToken);

  return {
    user: profile,
    session: sessionPayload(profile, accessToken, refreshToken),
  };
}

export async function refreshSession(refreshToken) {
  const payload = await verifyRefreshToken(refreshToken);
  if (!payload) throw ApiError.unauthorized('Invalid refresh token');

  const user = await User.findById(payload.sub).lean();
  if (!user?.isActive) throw ApiError.unauthorized('Account not found');

  await revokeRefreshToken(refreshToken);
  const profile = { id: user._id, email: user.email, name: user.name, role: user.role };
  const accessToken = signAccessToken(profile);
  const newRefresh = signRefreshToken(profile);
  await persistRefreshToken(user._id, newRefresh);

  return sessionPayload(profile, accessToken, newRefresh);
}

export async function logoutUser(refreshToken) {
  if (refreshToken) await revokeRefreshToken(refreshToken);
}

export async function getMe(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw ApiError.notFound('User not found');
  return { id: user._id, email: user.email, name: user.name, role: user.role };
}
