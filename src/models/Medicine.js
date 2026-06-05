import mongoose from 'mongoose';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';
import { StockStatus } from '../constants/enums.js';
import { deriveStockStatus } from '../utils/stockStatus.js';
import { env } from '../config/env.js';

const medicineSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    batchNumber: { type: String, required: true, trim: true, index: true },
    category: { type: String, trim: true, default: 'General', index: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    priceMinor: { type: Number, required: true, min: 0 },
    expiryDate: { type: Date, required: true, index: true },
    stockStatus: {
      type: String,
      enum: Object.values(StockStatus),
      default: StockStatus.IN_STOCK,
    },
    lowStockThreshold: { type: Number, default: null },
    isActive: { type: Boolean, default: true },
    distributorId: { type: String, default: null, index: true },
    createdById: { type: String, default: null },
  },
  { collection: 'medicines' },
);

medicineSchema.plugin(postgresFriendlyPlugin);

medicineSchema.pre('save', function preSave() {
  const threshold = this.lowStockThreshold ?? env.lowStockThreshold;
  this.stockStatus = deriveStockStatus(this.quantity, threshold);
});

medicineSchema.index({ name: 'text', sku: 'text', batchNumber: 'text' });

export const Medicine = mongoose.model('Medicine', medicineSchema);
