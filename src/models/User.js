import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';
import { UserRole } from '../constants/enums.js';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
      index: true,
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { collection: 'users' },
);

userSchema.plugin(postgresFriendlyPlugin);

userSchema.methods.comparePassword = function comparePassword(plain) {
  if (!plain || !this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(String(plain), this.passwordHash);
};

userSchema.statics.hashPassword = async function hashPassword(plain) {
  return bcrypt.hash(plain, 12);
};

export const User = mongoose.model('User', userSchema);
