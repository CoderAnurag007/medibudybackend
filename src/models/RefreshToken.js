import mongoose from 'mongoose';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';

const refreshTokenSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
    userAgent: { type: String, default: null },
  },
  { collection: 'refresh_tokens' },
);

refreshTokenSchema.plugin(postgresFriendlyPlugin);

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
