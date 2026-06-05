import { z } from 'zod';
import { StockStatus } from '../constants/enums.js';

export const listMedicinesSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(20),
    search: z.string().trim().optional(),
    category: z.string().trim().optional(),
    minStock: z.coerce.number().int().min(0).optional(),
    stockStatus: z.enum(Object.values(StockStatus)).optional(),
    distributorId: z.string().uuid().optional(),
    sortBy: z.enum(['name', 'quantity', 'expiryDate', 'priceMinor', 'createdAt']).default('name'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  }),
});

export const medicineIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

export const createMedicineSchema = z.object({
  body: z.object({
    sku: z.string().trim().min(1).max(32),
    name: z.string().trim().min(1).max(200),
    batchNumber: z.string().trim().min(1).max(64),
    category: z.string().trim().max(64).optional(),
    quantity: z.number().int().min(0).default(0),
    price: z.number().min(0),
    expiryDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    lowStockThreshold: z.number().int().min(0).optional(),
  }),
});

export const updateMedicineSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      batchNumber: z.string().trim().min(1).max(64).optional(),
      category: z.string().trim().max(64).optional(),
      quantity: z.number().int().min(0).optional(),
      price: z.number().min(0).optional(),
      expiryDate: z.string().optional(),
      lowStockThreshold: z.number().int().min(0).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((b) => Object.keys(b).length > 0, { message: 'At least one field required' }),
});
