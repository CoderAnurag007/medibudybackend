import mongoose from 'mongoose';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';
import { AdjustmentType } from '../constants/enums.js';

const stockAdjustmentSchema = new mongoose.Schema(
  {
    medicineId: { type: String, required: true, index: true },
    sku: { type: String, required: true },
    adjustmentType: {
      type: String,
      enum: Object.values(AdjustmentType),
      required: true,
    },
    quantityBefore: { type: Number, required: true, min: 0 },
    quantityDelta: { type: Number, required: true },
    quantityAfter: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, default: null },
    createdById: { type: String, required: true, index: true },
  },
  { collection: 'stock_adjustments' },
);

stockAdjustmentSchema.plugin(postgresFriendlyPlugin);

export const StockAdjustment = mongoose.model('StockAdjustment', stockAdjustmentSchema);
