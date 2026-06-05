import { z } from 'zod';

export const listDistributorsSchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
  }),
});
