import { z } from 'zod';
import { OrderStatus, OrderType } from '../constants/enums.js';

const orderItem = z
  .object({
    medicineId: z.string().uuid().optional(),
    sku: z.string().trim().min(1).max(32).optional(),
    medicineName: z.string().trim().min(1).max(200).optional(),
    batchNumber: z.string().trim().max(64).optional(),
    quantity: z.number().int().min(1),
    unitPrice: z.number().min(0).optional(),
  })
  .refine(
    (item) => item.medicineId || (item.sku && item.medicineName),
    { message: 'Each item needs medicineId or sku and medicineName' },
  );

const pharmacyOrderItem = z.object({
  medicineId: z.string().uuid(),
  quantity: z.number().int().min(1),
  unitPrice: z.number().min(0).optional(),
});

export const listOrdersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(Object.values(OrderStatus)).optional(),
    orderType: z.enum(Object.values(OrderType)).optional(),
    search: z.string().trim().optional(),
  }),
});

export const createOrderSchema = z.object({
  body: z.object({
    customerName: z.string().trim().max(200).optional(),
    distributorId: z.string().uuid().optional(),
    supplierId: z.string().uuid().optional(),
    items: z.array(orderItem).min(1),
    notes: z.string().trim().max(500).optional(),
  }),
});

export const createPharmacyOrderSchema = z.object({
  body: z.object({
    customerName: z.string().trim().max(200).optional(),
    distributorId: z.string().uuid().optional(),
    items: z.array(pharmacyOrderItem).min(1),
    notes: z.string().trim().max(500).optional(),
  }),
});

export const updateOrderStatusSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: z.enum(Object.values(OrderStatus)),
  }),
});

export const orderIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});
