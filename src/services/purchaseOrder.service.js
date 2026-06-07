import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Medicine } from '../models/Medicine.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import {
  OrderStatus,
  OrderType,
  UI_BADGE_BY_ORDER,
  UserRole,
} from '../constants/enums.js';
import { deriveStockStatus } from '../utils/stockStatus.js';
import { fromMinorUnits } from '../utils/stockStatus.js';
import { buildLineSummary, orderFilterForUser } from './orderScope.js';
import { env } from '../config/env.js';

const PHARMACY_TRANSITIONS = {
  [OrderStatus.PENDING]: [OrderStatus.ACCEPTED, OrderStatus.REJECTED, OrderStatus.OUT_OF_STOCK],
  [OrderStatus.ACCEPTED]: [OrderStatus.PROCESSING, OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.IN_TRANSIT]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
};

const PROCUREMENT_TRANSITIONS = {
  [OrderStatus.PENDING]: [OrderStatus.PROCESSING, OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.IN_TRANSIT]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
};

const TERMINAL_STATUSES = new Set([
  OrderStatus.DELIVERED,
  OrderStatus.REJECTED,
  OrderStatus.OUT_OF_STOCK,
  OrderStatus.CANCELLED,
]);

async function nextOrderNumber(orderType) {
  const prefix = orderType === OrderType.PHARMACY_ORDER ? 'PHO' : 'PO';
  const count = await PurchaseOrder.countDocuments({ orderType });
  return `${prefix}-${String(10001 + count).padStart(5, '0')}`;
}

async function userNameMap(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const users = await User.find({ _id: { $in: unique } }).select('name role').lean();
  return new Map(users.map((u) => [u._id, u]));
}

async function enrichOrderDto(doc) {
  const badge = UI_BADGE_BY_ORDER[doc.status] ?? UI_BADGE_BY_ORDER[OrderStatus.PENDING];
  const names = await userNameMap([doc.distributorId, doc.createdById]);
  const distributor = names.get(doc.distributorId);
  const creator = names.get(doc.createdById);

  return {
    id: doc._id,
    orderNumber: doc.orderNumber,
    orderType: doc.orderType,
    customer: doc.customerName || null,
    customerName: doc.customerName,
    distributorId: doc.distributorId ?? null,
    distributorName: distributor?.name ?? null,
    createdById: doc.createdById,
    createdByName: creator?.name ?? null,
    createdByRole: doc.createdByRole ?? null,
    lineSummary: buildLineSummary(doc.items),
    productCount: doc.items?.length ?? 0,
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

function assertTransition(orderType, current, next) {
  if (TERMINAL_STATUSES.has(current)) {
    throw ApiError.badRequest(`Order is already ${current} and cannot be updated`);
  }
  const map = orderType === OrderType.PHARMACY_ORDER ? PHARMACY_TRANSITIONS : PROCUREMENT_TRANSITIONS;
  const allowed = map[current] ?? [];
  if (!allowed.includes(next)) {
    throw ApiError.badRequest(`Cannot change status from ${current} to ${next}`);
  }
}

async function loadCatalogMedicines(catalogIds, user, orderType) {
  if (!catalogIds.length) return { medicines: [], medMap: new Map() };

  const filter = { _id: { $in: catalogIds }, isActive: true };
  if (orderType === OrderType.PHARMACY_ORDER) {
    filter.distributorId = { $ne: null, $exists: true };
  } else if (user.role === UserRole.DISTRIBUTOR) {
    filter.distributorId = user.id;
  }

  const medicines = await Medicine.find(filter).lean();
  const medMap = new Map(medicines.map((m) => [m._id, m]));
  if (medicines.length !== catalogIds.length) {
    throw ApiError.badRequest('One or more medicines not found or not available for this order type');
  }
  return { medicines, medMap };
}

function buildLineItems(items, medMap) {
  let totalMinor = 0;
  const lineItems = items.map((item) => {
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
  return { lineItems, totalMinor };
}

function resolveDistributorId({ body, user, medicines, orderType }) {
  if (orderType === OrderType.PHARMACY_ORDER) {
    const fromCatalog = medicines.map((m) => m.distributorId).filter(Boolean);
    const unique = [...new Set(fromCatalog)];
    if (unique.length !== 1) {
      throw ApiError.badRequest('All items must be from the same distributor catalog');
    }
    return unique[0];
  }
  if (user.role === UserRole.DISTRIBUTOR) return user.id;
  return body.distributorId ?? null;
}

async function validatePharmacyStock(order) {
  for (const item of order.items.filter((i) => i.medicineId)) {
    const med = await Medicine.findById(item.medicineId).lean();
    if (!med || med.distributorId !== order.distributorId) {
      throw ApiError.badRequest(`Medicine ${item.medicineName} is not in your catalog`);
    }
    if (med.quantity < item.quantity) {
      throw ApiError.badRequest(`Insufficient stock for ${item.medicineName} (need ${item.quantity}, have ${med.quantity})`);
    }
  }
}

function validatePharmacyOrderItems(items, medMap) {
  const totals = new Map();
  for (const item of items) {
    const med = medMap.get(item.medicineId);
    if (!med) throw ApiError.badRequest('One or more medicines not found');
    if (item.quantity < 1) throw ApiError.badRequest('Quantity must be at least 1');
    totals.set(item.medicineId, (totals.get(item.medicineId) ?? 0) + item.quantity);
  }
  for (const [medicineId, totalQty] of totals) {
    const med = medMap.get(medicineId);
    if (med.quantity < totalQty) {
      throw ApiError.badRequest(
        `Insufficient stock for ${med.name} (requested ${totalQty}, available ${med.quantity})`,
      );
    }
  }
}

function defaultProcurementExpiry() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d;
}

async function uniqueSkuForDistributor(baseSku, distributorId) {
  const normalized = (baseSku || 'ITEM').toUpperCase().trim().slice(0, 32);
  let sku = normalized;
  let attempt = 0;
  while (attempt < 5) {
    const existing = await Medicine.findOne({ sku, isActive: true }).lean();
    if (!existing || existing.distributorId === distributorId) return sku;
    attempt += 1;
    sku = `${normalized}-${attempt}`;
  }
  return `${normalized}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

async function addStockToMedicine(med, quantity, distributorId) {
  med.quantity += quantity;
  if (distributorId && !med.distributorId) med.distributorId = distributorId;
  const threshold = med.lowStockThreshold ?? env.lowStockThreshold;
  med.stockStatus = deriveStockStatus(med.quantity, threshold);
  await med.save();
  return med;
}

async function orderNeedsInventorySync(order, distributorId) {
  for (const item of order.items) {
    if (!item.medicineId) return true;
    const med = await Medicine.findById(item.medicineId).select('distributorId').lean();
    if (!med || med.distributorId !== distributorId) return true;
  }
  return false;
}

async function shouldProcessProcurementLine(item, distributorId, onlyUnlinkedItems) {
  if (!onlyUnlinkedItems) return true;
  if (!item.medicineId) return true;
  const med = await Medicine.findById(item.medicineId).select('distributorId').lean();
  return !med || med.distributorId !== distributorId;
}

export async function syncProcurementInventoryForUser(user) {
  if (user?.role !== UserRole.DISTRIBUTOR) return 0;

  const orders = await PurchaseOrder.find({
    orderType: OrderType.PROCUREMENT,
    createdById: user.id,
    status: OrderStatus.DELIVERED,
  });

  let synced = 0;
  for (const order of orders) {
    if (!order.distributorId) {
      order.distributorId = user.id;
      await order.save();
    }
    if (!(await orderNeedsInventorySync(order, user.id))) continue;
    await applyProcurementDelivery(order, { onlyUnlinkedItems: true });
    synced += 1;
  }
  return synced;
}

export async function applyProcurementDelivery(order, { onlyUnlinkedItems = false } = {}) {
  let distributorId = order.distributorId;
  if (!distributorId && order.createdById) {
    distributorId = order.createdById;
    order.distributorId = distributorId;
    await order.save();
  }
  if (!distributorId) return;

  let itemsDirty = false;

  for (const item of order.items) {
    if (!(await shouldProcessProcurementLine(item, distributorId, onlyUnlinkedItems))) continue;

    if (item.medicineId) {
      const med = await Medicine.findById(item.medicineId);
      if (med && med.distributorId === distributorId) {
        await addStockToMedicine(med, item.quantity, distributorId);
        continue;
      }
    }

    const baseSku = (item.sku || item.medicineName || 'ITEM').toUpperCase().trim();
    let med = await Medicine.findOne({ distributorId, sku: baseSku, isActive: true });

    if (!med) {
      const sku = await uniqueSkuForDistributor(baseSku, distributorId);
      med = await Medicine.create({
        sku,
        name: item.medicineName,
        batchNumber: item.batchNumber || '—',
        category: 'General',
        quantity: item.quantity,
        priceMinor: item.unitPriceMinor,
        expiryDate: defaultProcurementExpiry(),
        distributorId,
        createdById: order.createdById,
      });
    } else {
      await addStockToMedicine(med, item.quantity, distributorId);
    }

    item.medicineId = med._id;
    itemsDirty = true;
  }

  if (itemsDirty) {
    order.markModified('items');
    await order.save();
  }
}

async function applyPharmacyDelivery(order) {
  await validatePharmacyStock(order);
  for (const item of order.items.filter((i) => i.medicineId)) {
    const med = await Medicine.findById(item.medicineId);
    if (!med) continue;
    med.quantity -= item.quantity;
    const threshold = med.lowStockThreshold ?? env.lowStockThreshold;
    med.stockStatus = deriveStockStatus(med.quantity, threshold);
    await med.save();
  }
}

export async function listPurchaseOrders(query, user) {
  const { page, limit, status, search, orderType } = query;
  const filter = { ...orderFilterForUser(user, orderType) };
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
    items: await Promise.all(items.map(enrichOrderDto)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPurchaseOrderById(id, user) {
  const filter = { _id: id, ...orderFilterForUser(user) };
  const doc = await PurchaseOrder.findOne(
    user?.role === UserRole.ADMIN ? { _id: id } : filter,
  ).lean();
  if (!doc) throw ApiError.notFound('Order not found');
  return enrichOrderDto(doc);
}

export async function createPharmacyOrder(body, user) {
  if (user.role !== UserRole.PHARMACIST) {
    throw ApiError.forbidden('Only pharmacists can place pharmacy orders');
  }

  const catalogIds = body.items.map((i) => i.medicineId).filter(Boolean);
  if (catalogIds.length !== body.items.length) {
    throw ApiError.badRequest('Pharmacy orders must use catalog medicines only');
  }

  const { medMap } = await loadCatalogMedicines(catalogIds, user, OrderType.PHARMACY_ORDER);
  validatePharmacyOrderItems(body.items, medMap);

  const byDistributor = new Map();
  for (const item of body.items) {
    const med = medMap.get(item.medicineId);
    if (!med?.distributorId) {
      throw ApiError.badRequest(
        `Medicine ${med?.name ?? 'item'} is not available from a distributor`,
      );
    }
    const list = byDistributor.get(med.distributorId) ?? [];
    list.push(item);
    byDistributor.set(med.distributorId, list);
  }

  const orders = [];
  for (const [distributorId, items] of byDistributor) {
    const { lineItems, totalMinor } = buildLineItems(items, medMap);
    const doc = await PurchaseOrder.create({
      orderNumber: await nextOrderNumber(OrderType.PHARMACY_ORDER),
      orderType: OrderType.PHARMACY_ORDER,
      customerName: body.customerName?.trim() || user.name,
      distributorId,
      status: OrderStatus.PENDING,
      items: lineItems,
      itemCount: lineItems.reduce((s, i) => s + i.quantity, 0),
      totalMinor,
      notes: body.notes ?? null,
      createdById: user.id,
      createdByRole: user.role,
    });
    orders.push(await enrichOrderDto(doc.toObject()));
  }

  return orders;
}

export async function createProcurementOrder(body, user) {
  if (![UserRole.DISTRIBUTOR, UserRole.ADMIN].includes(user.role)) {
    throw ApiError.forbidden('Only distributors can create purchase orders');
  }

  const catalogIds = body.items.map((i) => i.medicineId).filter(Boolean);
  const { medMap } = catalogIds.length
    ? await loadCatalogMedicines(catalogIds, user, OrderType.PROCUREMENT)
    : { medMap: new Map() };

  const distributorId = user.role === UserRole.DISTRIBUTOR ? user.id : body.distributorId ?? null;
  const { lineItems, totalMinor } = buildLineItems(body.items, medMap);

  const doc = await PurchaseOrder.create({
    orderNumber: await nextOrderNumber(OrderType.PROCUREMENT),
    orderType: OrderType.PROCUREMENT,
    customerName: body.customerName?.trim() || user.name,
    supplierId: body.supplierId ?? null,
    distributorId,
    status: OrderStatus.PENDING,
    items: lineItems,
    itemCount: lineItems.reduce((s, i) => s + i.quantity, 0),
    totalMinor,
    notes: body.notes ?? null,
    createdById: user.id,
    createdByRole: user.role,
  });

  return enrichOrderDto(doc.toObject());
}

/** @deprecated use createPharmacyOrder or createProcurementOrder */
export async function createPurchaseOrder(body, user) {
  if (user.role === UserRole.PHARMACIST) return createPharmacyOrder(body, user);
  return createProcurementOrder(body, user);
}

export async function updatePurchaseOrderStatus(id, status, user) {
  const doc = await PurchaseOrder.findById(id);
  if (!doc) throw ApiError.notFound('Order not found');

  if (user.role === UserRole.DISTRIBUTOR) {
    if (doc.orderType === OrderType.PHARMACY_ORDER && doc.distributorId !== user.id) {
      throw ApiError.forbidden('Not your received order');
    }
    if (doc.orderType === OrderType.PROCUREMENT && doc.createdById !== user.id) {
      throw ApiError.forbidden('Not your purchase order');
    }
  } else if (user.role === UserRole.PHARMACIST) {
    throw ApiError.forbidden('Pharmacists cannot update order status');
  }

  assertTransition(doc.orderType, doc.status, status);

  if (
    doc.orderType === OrderType.PHARMACY_ORDER &&
    status === OrderStatus.ACCEPTED
  ) {
    await validatePharmacyStock(doc);
  }

  const prev = doc.status;
  doc.status = status;
  doc.statusUpdatedAt = new Date();
  await doc.save();

  if (status === OrderStatus.DELIVERED && prev !== OrderStatus.DELIVERED) {
    if (doc.orderType === OrderType.PROCUREMENT) {
      await applyProcurementDelivery(doc);
    } else {
      await applyPharmacyDelivery(doc);
    }
  }

  return enrichOrderDto(doc.toObject());
}
