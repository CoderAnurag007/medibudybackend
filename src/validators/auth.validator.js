import { z } from 'zod';
import { UserRole } from '../constants/enums.js';

const roleEnum = z.enum([UserRole.PHARMACIST, UserRole.ADMIN, UserRole.DISTRIBUTOR]);

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(255),
    password: z.string().min(6).max(128),
    role: roleEnum,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1, 'Password is required'),
    role: roleEnum,
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1),
  }),
});

export const logoutSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1).optional(),
  }),
});
