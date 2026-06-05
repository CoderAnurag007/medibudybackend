import { Medicine } from '../models/Medicine.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import {
  OrderStatus,
  OrderType,
  StockStatus,
  UI_BADGE_BY_ORDER,
  UserRole,
} from '../constants/enums.js';
import { env } from '../config/env.js';
import { daysUntil, formatExpiry, fromMinorUnits } from '../utils/stockStatus.js';
import { buildLineSummary, medicineFilterForUser, orderFilterForUser } from './orderScope.js';
import { syncProcurementInventoryForUser } from './purchaseOrder.service.js';
import { User } from '../models/User.js';

function relativeTime(date) {
  const diff = Date.now() - new Date(date).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

function metricsForRole(user, stats) {
  const { totalItems, categoryCount, pharmacyPending, procurementActive, lowStockAlerts } = stats;
  const isPharmacist = user?.role === UserRole.PHARMACIST;
  const isDistributor = user?.role === UserRole.DISTRIBUTOR;

  if (isPharmacist) {
    return [
      {
        title: 'Catalog Items',
        value: totalItems.toLocaleString('en-IN'),
        subtitle: `Across ${categoryCount.length} categories`,
        trend: 'up',
        trendValue: '+2.4%',
        accent: 'sky',
      },
      {
        title: 'My Orders',
        value: String(pharmacyPending),
        subtitle: 'Awaiting distributor response',
        trend: 'up',
        trendValue: '+12%',
        accent: 'violet',
      },
      {
        title: 'Low Stock Alerts',
        value: String(lowStockAlerts),
        subtitle: 'From distributor catalog',
        trend: 'down',
        trendValue: '3 resolved',
        accent: 'amber',
      },
    ];
  }

  if (isDistributor) {
    return [
      {
        title: 'My Catalog Items',
        value: totalItems.toLocaleString('en-IN'),
        subtitle: `Across ${categoryCount.length} categories`,
        trend: 'up',
        trendValue: '+2.4%',
        accent: 'sky',
      },
      {
        title: 'Received Orders',
        value: String(pharmacyPending),
        subtitle: 'Pharmacy requests pending',
        trend: 'up',
        trendValue: '+12%',
        accent: 'violet',
      },
      {
        title: 'Purchase Orders',
        value: String(procurementActive),
        subtitle: 'Stock-in orders in progress',
        trend: 'down',
        trendValue: 'Active',
        accent: 'amber',
      },
    ];
  }

  return [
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
      value: String(pharmacyPending + procurementActive),
      subtitle: 'Pharmacy + procurement',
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
  ];
}

export async function getDashboardSummary(user) {
  await syncProcurementInventoryForUser(user);

  const medFilter = medicineFilterForUser(user);
  const activeStatuses = { $nin: [OrderStatus.CANCELLED, OrderStatus.DELIVERED, OrderStatus.REJECTED, OrderStatus.OUT_OF_STOCK] };

  const pharmacyFilter = { ...orderFilterForUser(user, OrderType.PHARMACY_ORDER), status: activeStatuses };
  const procurementFilter = { ...orderFilterForUser(user, OrderType.PROCUREMENT), status: activeStatuses };
  const pharmacyPendingFilter = {
    ...orderFilterForUser(user, OrderType.PHARMACY_ORDER),
    status: OrderStatus.PENDING,
  };

  const [totalItems, categoryCount, pharmacyActive, procurementActive, pharmacyPending, lowStockAlerts] =
    await Promise.all([
      Medicine.countDocuments(medFilter),
      Medicine.distinct('category', medFilter),
      PurchaseOrder.countDocuments(pharmacyFilter),
      PurchaseOrder.countDocuments(procurementFilter),
      PurchaseOrder.countDocuments(pharmacyPendingFilter),
      Medicine.countDocuments({
        ...medFilter,
        stockStatus: { $in: [StockStatus.LOW_STOCK, StockStatus.OUT_OF_STOCK] },
      }),
    ]);

  return {
    metrics: metricsForRole(user, {
      totalItems,
      categoryCount,
      pharmacyPending: user?.role === UserRole.DISTRIBUTOR ? pharmacyPending : pharmacyActive,
      procurementActive,
      lowStockAlerts,
    }),
    raw: {
      totalItems,
      pharmacyActive,
      procurementActive,
      pharmacyPending,
      lowStockAlerts,
      categoryCount: categoryCount.length,
    },
  };
}

async function mapRecentOrders(orders, user) {
  const userIds = orders.flatMap((o) => [o.distributorId, o.createdById]).filter(Boolean);
  const users = userIds.length
    ? await User.find({ _id: { $in: [...new Set(userIds)] } }).select('name').lean()
    : [];
  const nameMap = new Map(users.map((u) => [u._id, u.name]));

  return orders.map((o) => {
    const badge = UI_BADGE_BY_ORDER[o.status] ?? UI_BADGE_BY_ORDER[OrderStatus.PENDING];
    const distributorName = nameMap.get(o.distributorId) ?? null;
    const createdByName = nameMap.get(o.createdById) ?? null;
    const lineSummary = buildLineSummary(o.items);

    let subtitle = lineSummary;
    if (user?.role === UserRole.PHARMACIST && distributorName) {
      subtitle = `${distributorName} · ${lineSummary}`;
    } else if (user?.role === UserRole.DISTRIBUTOR) {
      if (o.orderType === OrderType.PHARMACY_ORDER && o.customerName) {
        subtitle = `${o.customerName} · ${lineSummary}`;
      } else if (o.orderType === OrderType.PROCUREMENT) {
        subtitle = `Stock-in · ${lineSummary}`;
      }
    }

    return {
      id: o.orderNumber,
      orderNumber: o.orderNumber,
      orderId: o._id,
      orderType: o.orderType,
      title: o.orderNumber,
      customer: o.customerName || createdByName || '—',
      customerName: o.customerName,
      distributorName,
      createdByName,
      createdByRole: o.createdByRole,
      lineSummary,
      productCount: o.items?.length ?? 0,
      subtitle,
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

export async function getRecentOrders(limit = 10, user, orderType) {
  const orders = await PurchaseOrder.find(orderFilterForUser(user, orderType))
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return mapRecentOrders(orders, user);
}

export async function getExpiryAlerts(limit = 10, user) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + env.expiryAlertDays);

  const medicines = await Medicine.find({
    ...medicineFilterForUser(user),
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
