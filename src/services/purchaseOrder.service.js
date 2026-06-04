import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Medicine } from '../models/Medicine.js';
import { ApiError } from '../utils/ApiError.js';
import { OrderStatus, UI_BADGE_BY_ORDER } from '../constants/enums.js';
import { fromMinorUnits, toMinorUnits } from '../utils/stockStatus.js';

async function nextOrderNumber() {
  const count = await PurchaseOrder.countDocuments();
  return `ORD-${9982 - count}`;
}

function toOrderDto(doc) {
  const badge = UI_BADGE_BY_ORDER[doc.status] ?? UI_BADGE_BY_ORDER[OrderStatus.PENDING];
  return {
    id: doc._id,
    orderNumber: doc.orderNumber,
    customer: doc.customerName || '—',
    customerName: doc.customerName,
    supplierId: doc.supplierId,
    status: badge.status,
    statusText: badge.statusText,
    orderStatus: doc.status,
    items: doc.items,
    itemCount: doc.itemCount,
    value: fromMinorUnits(doc.totalMinor).formatted,
    totalMinor: doc.totalMinor,
    notes: doc.notes,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export async function listPurchaseOrders(query) {
  const { page, limit, status, search } = query;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ orderNumber: regex }, { customerName: regex }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    PurchaseOrder.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    PurchaseOrder.countDocuments(filter),
  ]);

  return {
    items: items.map(toOrderDto),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPurchaseOrderById(id) {
  const doc = await PurchaseOrder.findById(id).lean();
  if (!doc) throw ApiError.notFound('Purchase order not found');
  return toOrderDto(doc);
}

export async function createPurchaseOrder(body, userId) {
  const catalogIds = body.items.map((i) => i.medicineId).filter(Boolean);
  const medicines = catalogIds.length
    ? await Medicine.find({ _id: { $in: catalogIds }, isActive: true }).lean()
    : [];
  const medMap = new Map(medicines.map((m) => [m._id, m]));

  if (medicines.length !== catalogIds.length) {
    throw ApiError.badRequest('One or more medicines not found in inventory');
  }

  let totalMinor = 0;
  const lineItems = body.items.map((item) => {
    if (item.medicineId) {
      const med = medMap.get(item.medicineId);
      const unitPriceMinor =
        item.unitPrice != null ? Math.round(Number(item.unitPrice) * 100) : med.priceMinor;
      const lineTotalMinor = unitPriceMinor * item.quantity;
      totalMinor += lineTotalMinor;
      return {
        medicineId: med._id,
        sku: med.sku,
        medicineName: med.name,
        batchNumber: med.batchNumber ?? null,
        quantity: item.quantity,
        unitPriceMinor,
        lineTotalMinor,
      };
    }

    const unitPriceMinor = Math.round(Number(item.unitPrice ?? 0) * 100);
    const lineTotalMinor = unitPriceMinor * item.quantity;
    totalMinor += lineTotalMinor;
    return {
      medicineId: null,
      sku: item.sku,
      medicineName: item.medicineName,
      batchNumber: item.batchNumber ?? null,
      quantity: item.quantity,
      unitPriceMinor,
      lineTotalMinor,
    };
  });

  const doc = await PurchaseOrder.create({
    orderNumber: await nextOrderNumber(),
    customerName: body.customerName?.trim() || null,
    supplierId: body.supplierId ?? null,
    status: OrderStatus.PENDING,
    items: lineItems,
    itemCount: lineItems.reduce((s, i) => s + i.quantity, 0),
    totalMinor,
    notes: body.notes ?? null,
    createdById: userId,
  });

  return toOrderDto(doc.toObject());
}

export async function updatePurchaseOrderStatus(id, status) {
  const doc = await PurchaseOrder.findById(id);
  if (!doc) throw ApiError.notFound('Purchase order not found');

  const prev = doc.status;
  doc.status = status;
  doc.statusUpdatedAt = new Date();
  await doc.save();

  if (status === OrderStatus.DELIVERED && prev !== OrderStatus.DELIVERED) {
    await applyStockFromOrder(doc);
  }

  return toOrderDto(doc.toObject());
}

async function applyStockFromOrder(order) {
  const catalogLines = order.items.filter((item) => item.medicineId);
  await Promise.all(
    catalogLines.map((item) =>
      Medicine.findByIdAndUpdate(item.medicineId, { $inc: { quantity: item.quantity } }),
    ),
  );
}
