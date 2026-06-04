import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpires },
  );
}

export function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, type: 'refresh' }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpires,
  });
}

export async function persistRefreshToken(userId, refreshToken, userAgent) {
  const decoded = jwt.decode(refreshToken);
  const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 7 * 86400000);

  await RefreshToken.create({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt,
    userAgent: userAgent ?? null,
  });
}

export async function revokeRefreshToken(refreshToken) {
  await RefreshToken.updateOne(
    { tokenHash: hashToken(refreshToken), revokedAt: null },
    { revokedAt: new Date() },
  );
}

export async function verifyRefreshToken(refreshToken) {
  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch {
    return null;
  }

  const stored = await RefreshToken.findOne({
    userId: payload.sub,
    tokenHash: hashToken(refreshToken),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();

  return stored ? payload : null;
}

export function sessionPayload(user, accessToken, refreshToken) {
  const refreshDecoded = jwt.decode(refreshToken);
  return {
    token: accessToken,
    refreshToken,
    expiresAt: refreshDecoded?.exp ? refreshDecoded.exp * 1000 : Date.now() + 7 * 86400000,
    email: user.email,
    role: user.role,
    name: user.name,
  };
}
