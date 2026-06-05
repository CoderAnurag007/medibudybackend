import { OrderType, UserRole } from '../constants/enums.js';

export function medicineFilterForUser(user) {
  const filter = { isActive: true };
  if (user?.role === UserRole.DISTRIBUTOR) {
    filter.distributorId = user.id;
  } else if (user?.role === UserRole.PHARMACIST) {
    filter.distributorId = { $ne: null, $exists: true };
  }
  return filter;
}

export function orderFilterForUser(user, orderType) {
  if (!user) return orderType ? { orderType } : {};

  if (user.role === UserRole.PHARMACIST) {
    return {
      orderType: OrderType.PHARMACY_ORDER,
      createdById: user.id,
    };
  }

  if (user.role === UserRole.DISTRIBUTOR) {
    if (orderType === OrderType.PROCUREMENT) {
      return { orderType: OrderType.PROCUREMENT, createdById: user.id };
    }
    if (orderType === OrderType.PHARMACY_ORDER) {
      return { orderType: OrderType.PHARMACY_ORDER, distributorId: user.id };
    }
    return { distributorId: user.id };
  }

  return orderType ? { orderType } : {};
}

export function buildLineSummary(items = []) {
  if (!items.length) return 'No line items';
  const names = items.map((i) => i.medicineName).filter(Boolean);
  if (!names.length) return `${items.length} item(s)`;
  if (names.length === 1) return names[0];
  return `${names[0]} +${names.length - 1} more`;
}
