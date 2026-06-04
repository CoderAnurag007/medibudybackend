import { Medicine } from '../models/Medicine.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { OrderStatus, StockStatus, UI_BADGE_BY_ORDER } from '../constants/enums.js';
import { env } from '../config/env.js';
import { daysUntil, formatExpiry, fromMinorUnits } from '../utils/stockStatus.js';

function relativeTime(date) {
  const diff = Date.now() - new Date(date).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

export async function getDashboardSummary() {
  const [totalItems, categoryCount, activeOrders, pendingDispatch, lowStockAlerts] =
    await Promise.all([
      Medicine.countDocuments({ isActive: true }),
      Medicine.distinct('category', { isActive: true }),
      PurchaseOrder.countDocuments({
        status: { $nin: [OrderStatus.CANCELLED, OrderStatus.DELIVERED] },
      }),
      PurchaseOrder.countDocuments({ status: OrderStatus.PENDING }),
      Medicine.countDocuments({
        isActive: true,
        stockStatus: { $in: [StockStatus.LOW_STOCK, StockStatus.OUT_OF_STOCK] },
      }),
    ]);

  return {
    metrics: [
      {
        title: 'Total Inventory Items',
        value: totalItems.toLocaleString('en-IN'),
        subtitle: `Across ${categoryCount.length} categories`,
        trend: 'up',
        trendValue: '+2.4%',
        accent: 'sky',
      },
      {
        title: 'Active Orders',
        value: String(activeOrders),
        subtitle: `${pendingDispatch} pending dispatch`,
        trend: 'up',
        trendValue: '+12%',
        accent: 'violet',
      },
      {
        title: 'Low Stock Alerts',
        value: String(lowStockAlerts),
        subtitle: 'Needs immediate reorder',
        trend: 'down',
        trendValue: '3 resolved',
        accent: 'amber',
      },
    ],
    raw: { totalItems, activeOrders, lowStockAlerts, categoryCount: categoryCount.length },
  };
}

export async function getRecentOrders(limit = 10) {
  const orders = await PurchaseOrder.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return orders.map((o) => {
    const badge = UI_BADGE_BY_ORDER[o.status] ?? UI_BADGE_BY_ORDER[OrderStatus.PENDING];
    return {
      id: o.orderNumber,
      orderId: o._id,
      customer: o.customerName || '—',
      items: o.itemCount,
      value: fromMinorUnits(o.totalMinor).formatted,
      totalMinor: o.totalMinor,
      status: badge.status,
      statusText: badge.statusText,
      orderStatus: o.status,
      time: relativeTime(o.createdAt),
      createdAt: o.createdAt,
    };
  });
}

export async function getExpiryAlerts(limit = 10) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + env.expiryAlertDays);

  const medicines = await Medicine.find({
    isActive: true,
    expiryDate: { $lte: cutoff },
    quantity: { $gt: 0 },
  })
    .sort({ expiryDate: 1 })
    .limit(limit)
    .lean();

  return medicines.map((m) => ({
    medicineId: m._id,
    name: m.name,
    batch: m.batchNumber,
    exp: formatExpiry(m.expiryDate),
    days: daysUntil(m.expiryDate),
    stock: m.quantity,
  }));
}
