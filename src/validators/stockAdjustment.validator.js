import { z } from 'zod';
import { AdjustmentType } from '../constants/enums.js';

export const createAdjustmentSchema = z.object({
  body: z.object({
    medicineId: z.string().uuid(),
    adjustmentType: z.enum(Object.values(AdjustmentType)),
    quantityDelta: z.number().int().refine((n) => n !== 0, { message: 'quantityDelta cannot be 0' }),
    reason: z.string().trim().max(300).optional(),
  }),
});
