import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/User.js';

export const authenticate = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing or invalid authorization header'));
  }

  try {
    const payload = jwt.verify(header.slice(7), env.jwt.accessSecret);
    const user = await User.findById(payload.sub).lean();
    if (!user?.isActive) {
      return next(ApiError.unauthorized('Account inactive or not found'));
    }
    req.user = { id: user._id, email: user.email, name: user.name, role: user.role };
    return next();
  } catch {
    return next(ApiError.unauthorized('Invalid or expired token'));
  }
};

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden('Insufficient permissions for this action'));
  }
  return next();
};
