import { Supplier } from '../models/Supplier.js';
import { ApiError } from '../utils/ApiError.js';

export async function listSuppliers({ page = 1, limit = 50, search } = {}) {
  const filter = { isActive: true };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { code: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Supplier.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Supplier.countDocuments(filter),
  ]);

  return {
    items: items.map((s) => ({
      id: s._id,
      code: s.code,
      name: s.name,
      contactEmail: s.contactEmail,
      contactPhone: s.contactPhone,
      address: s.address,
    })),
    meta: { page, limit, total },
  };
}

export async function createSupplier(body) {
  const code =
    body.code?.toUpperCase() ??
    `SUP-${Date.now().toString(36).slice(-6).toUpperCase()}`;

  const doc = await Supplier.create({
    code,
    name: body.name,
    contactEmail: body.contactEmail ?? null,
    contactPhone: body.contactPhone ?? null,
    address: body.address ?? null,
  });

  return { id: doc._id, code: doc.code, name: doc.name };
}

export async function getSupplierById(id) {
  const doc = await Supplier.findById(id).lean();
  if (!doc) throw ApiError.notFound('Supplier not found');
  return doc;
}
