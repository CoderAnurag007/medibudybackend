import mongoose from 'mongoose';
import { postgresFriendlyPlugin } from './plugins/postgresFriendly.js';

const supplierSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    contactEmail: { type: String, trim: true, lowercase: true, default: null },
    contactPhone: { type: String, trim: true, default: null },
    address: { type: String, trim: true, default: null },
    isActive: { type: Boolean, default: true },
  },
  { collection: 'suppliers' },
);

supplierSchema.plugin(postgresFriendlyPlugin);

export const Supplier = mongoose.model('Supplier', supplierSchema);
