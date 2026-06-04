import { Medicine } from '../models/Medicine.js';
import { ApiError } from '../utils/ApiError.js';
import {
  UI_BADGE_BY_STOCK,
  StockStatus,
} from '../constants/enums.js';
import {
  deriveStockStatus,
  formatExpiry,
  fromMinorUnits,
  toMinorUnits,
} from '../utils/stockStatus.js';

export function toMedicineDto(doc) {
  const price = fromMinorUnits(doc.priceMinor);
  const badge = UI_BADGE_BY_STOCK[doc.stockStatus] ?? UI_BADGE_BY_STOCK[StockStatus.IN_STOCK];
  return {
    id: doc._id,
    sku: doc.sku,
    name: doc.name,
    batch: doc.batchNumber,
    batchNumber: doc.batchNumber,
    category: doc.category,
    stock: doc.quantity,
    quantity: doc.quantity,
    price: price.formatted,
    priceMinor: doc.priceMinor,
    priceAmount: price.amount,
    status: badge.status,
    statusText: badge.statusText,
    stockStatus: doc.stockStatus,
    exp: formatExpiry(doc.expiryDate),
    expiryDate: doc.expiryDate,
    isActive: doc.isActive,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function listMedicines(query) {
  const {
    page,
    limit,
    search,
    category,
    minStock,
    stockStatus,
    sortBy,
    sortOrder,
  } = query;

  const filter = { isActive: true };
  if (category) filter.category = new RegExp(`^${category}$`, 'i');
  if (minStock != null) filter.quantity = { $gte: minStock };
  if (stockStatus) filter.stockStatus = stockStatus;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { batchNumber: regex }];
  }

  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Medicine.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Medicine.countDocuments(filter),
  ]);

  return {
    items: items.map(toMedicineDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      from: total === 0 ? 0 : skip + 1,
      to: Math.min(skip + limit, total),
    },
  };
}

export async function getMedicineById(id) {
  const doc = await Medicine.findById(id).lean();
  if (!doc) throw ApiError.notFound('Medicine not found');
  return toMedicineDto(doc);
}

export async function createMedicine(body, userId) {
  const expiryDate = new Date(body.expiryDate);
  if (Number.isNaN(expiryDate.getTime())) throw ApiError.badRequest('Invalid expiry date');

  const doc = await Medicine.create({
    sku: body.sku.toUpperCase(),
    name: body.name,
    batchNumber: body.batchNumber,
    category: body.category ?? 'General',
    quantity: body.quantity ?? 0,
    priceMinor: toMinorUnits(body.price),
    expiryDate,
    lowStockThreshold: body.lowStockThreshold,
    stockStatus: deriveStockStatus(body.quantity ?? 0, body.lowStockThreshold),
    createdById: userId,
  });

  return toMedicineDto(doc.toObject());
}

export async function updateMedicine(id, body) {
  const doc = await Medicine.findById(id);
  if (!doc) throw ApiError.notFound('Medicine not found');

  if (body.name != null) doc.name = body.name;
  if (body.batchNumber != null) doc.batchNumber = body.batchNumber;
  if (body.category != null) doc.category = body.category;
  if (body.quantity != null) doc.quantity = body.quantity;
  if (body.price != null) doc.priceMinor = toMinorUnits(body.price);
  if (body.expiryDate != null) {
    const d = new Date(body.expiryDate);
    if (Number.isNaN(d.getTime())) throw ApiError.badRequest('Invalid expiry date');
    doc.expiryDate = d;
  }
  if (body.lowStockThreshold != null) doc.lowStockThreshold = body.lowStockThreshold;
  if (body.isActive != null) doc.isActive = body.isActive;

  await doc.save();
  return toMedicineDto(doc.toObject());
}

export async function deleteMedicine(id) {
  const doc = await Medicine.findByIdAndUpdate(id, { isActive: false }, { new: true });
  if (!doc) throw ApiError.notFound('Medicine not found');
  return { id: doc._id, deleted: true };
}
