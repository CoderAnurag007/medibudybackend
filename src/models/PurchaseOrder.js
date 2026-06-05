import mongoose from 'mongoose';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';
import { OrderStatus, OrderType } from '../constants/enums.js';

const orderItemSchema = new mongoose.Schema(
  {
    medicineId: { type: String, default: null },
    sku: { type: String, required: true },
    medicineName: { type: String, required: true },
    batchNumber: { type: String, default: null },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    orderType: {
      type: String,
      enum: Object.values(OrderType),
      default: OrderType.PHARMACY_ORDER,
      index: true,
    },
    customerName: { type: String, required: false, trim: true, default: null, index: true },
    supplierId: { type: String, default: null, index: true },
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PENDING,
      index: true,
    },
    items: { type: [orderItemSchema], required: true, validate: (v) => v.length > 0 },
    itemCount: { type: Number, required: true, min: 1 },
    totalMinor: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true, default: null },
    distributorId: { type: String, default: null, index: true },
    createdById: { type: String, required: true, index: true },
    createdByRole: { type: String, default: null, index: true },
    statusUpdatedAt: { type: Date, default: Date.now },
  },
  { collection: 'purchase_orders' },
);

purchaseOrderSchema.plugin(postgresFriendlyPlugin);

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
