import { Medicine } from '../models/Medicine.js';
import { User } from '../models/User.js';
import { syncProcurementInventoryForUser } from './purchaseOrder.service.js';
import { ApiError } from '../utils/ApiError.js';
import {
  UI_BADGE_BY_STOCK,
  StockStatus,
  UserRole,
} from '../constants/enums.js';
import {
  deriveStockStatus,
  formatExpiry,
  fromMinorUnits,
  toMinorUnits,
} from '../utils/stockStatus.js';

export function toMedicineDto(doc, distributorName = null) {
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
    distributorId: doc.distributorId ?? null,
    distributorName: distributorName ?? doc.distributorName ?? null,
    isActive: doc.isActive,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function distributorNameMap(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const users = await User.find({ _id: { $in: unique } }).select('name').lean();
  return new Map(users.map((u) => [u._id, u.name]));
}

async function mapMedicinesWithDistributors(docs) {
  const names = await distributorNameMap(docs.map((d) => d.distributorId));
  return docs.map((doc) => toMedicineDto(doc, names.get(doc.distributorId) ?? null));
}

async function buildListFilter(query, user) {
  const filter = { isActive: true };

  if (user?.role === UserRole.DISTRIBUTOR) {
    filter.distributorId = user.id;
  } else if (user?.role === UserRole.PHARMACIST) {
    filter.distributorId = query.distributorId
      ? query.distributorId
      : { $ne: null, $exists: true };
  } else if (query.distributorId) {
    filter.distributorId = query.distributorId;
  }

  if (query.category) filter.category = new RegExp(`^${query.category}$`, 'i');
  if (query.minStock != null) filter.quantity = { $gte: query.minStock };
  if (query.stockStatus) filter.stockStatus = query.stockStatus;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const or = [{ name: regex }, { sku: regex }, { batchNumber: regex }];
    if ([UserRole.PHARMACIST, UserRole.ADMIN].includes(user?.role)) {
      const distributors = await User.find({ role: UserRole.DISTRIBUTOR, name: regex })
        .select('_id')
        .lean();
      const ids = distributors.map((d) => d._id);
      if (ids.length) or.push({ distributorId: { $in: ids } });
    }
    filter.$or = or;
  }

  return filter;
}

export async function listMedicines(query, user) {
  const {
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  await syncProcurementInventoryForUser(user);

  const filter = await buildListFilter(query, user);
  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Medicine.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Medicine.countDocuments(filter),
  ]);

  return {
    items: await mapMedicinesWithDistributors(items),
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
  const names = await distributorNameMap([doc.distributorId]);
  return toMedicineDto(doc, names.get(doc.distributorId) ?? null);
}

export async function createMedicine(body, user) {
  const expiryDate = new Date(body.expiryDate);
  if (Number.isNaN(expiryDate.getTime())) throw ApiError.badRequest('Invalid expiry date');

  const distributorId = user.role === UserRole.DISTRIBUTOR ? user.id : null;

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
    distributorId,
    createdById: user.id,
  });

  const names = await distributorNameMap([distributorId]);
  return toMedicineDto(doc.toObject(), names.get(distributorId) ?? user.name);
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
  const names = await distributorNameMap([doc.distributorId]);
  return toMedicineDto(doc.toObject(), names.get(doc.distributorId) ?? null);
}

export async function deleteMedicine(id) {
  const doc = await Medicine.findByIdAndUpdate(id, { isActive: false }, { new: true });
  if (!doc) throw ApiError.notFound('Medicine not found');
  return { id: doc._id, deleted: true };
}
