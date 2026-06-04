import { z } from 'zod';

export const createSupplierSchema = z.object({
  body: z.object({
    code: z.string().trim().min(1).max(32).optional(),
    name: z.string().trim().min(1).max(200),
    contactEmail: z.string().email().optional().nullable(),
    contactPhone: z.string().trim().max(20).optional().nullable(),
    address: z.string().trim().max(500).optional().nullable(),
  }),
});

export const supplierIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
