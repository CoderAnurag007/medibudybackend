/** String enums — map 1:1 to Postgres CHECK constraints or ENUM types on migration */

export const UserRole = {
  PHARMACIST: 'pharmacist',
  ADMIN: 'admin',
  DISTRIBUTOR: 'distributor',
};

export const StockStatus = {
  IN_STOCK: 'in_stock',
  LOW_STOCK: 'low_stock',
  OUT_OF_STOCK: 'out_of_stock',
};

export const OrderType = {
  PHARMACY_ORDER: 'pharmacy_order',
  PROCUREMENT: 'procurement',
};

export const OrderStatus = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  OUT_OF_STOCK: 'out_of_stock',
  PROCESSING: 'processing',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

export const AdjustmentType = {
  INCREASE: 'increase',
  DECREASE: 'decrease',
  CORRECTION: 'correction',
};

export const UI_BADGE_BY_STOCK = {
  [StockStatus.IN_STOCK]: { status: 'success', statusText: 'In Stock' },
  [StockStatus.LOW_STOCK]: { status: 'warning', statusText: 'Low Stock' },
  [StockStatus.OUT_OF_STOCK]: { status: 'error', statusText: 'Out of Stock' },
};

export const UI_BADGE_BY_ORDER = {
  [OrderStatus.DELIVERED]: { status: 'success', statusText: 'Delivered' },
  [OrderStatus.IN_TRANSIT]: { status: 'info', statusText: 'In Transit' },
  [OrderStatus.PROCESSING]: { status: 'warning', statusText: 'Processing' },
  [OrderStatus.ACCEPTED]: { status: 'info', statusText: 'Accepted' },
  [OrderStatus.PENDING]: { status: 'neutral', statusText: 'Pending' },
  [OrderStatus.REJECTED]: { status: 'error', statusText: 'Rejected' },
  [OrderStatus.OUT_OF_STOCK]: { status: 'error', statusText: 'Out of Stock' },
  [OrderStatus.CANCELLED]: { status: 'error', statusText: 'Cancelled' },
};
