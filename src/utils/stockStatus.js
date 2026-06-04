import { StockStatus } from '../constants/enums.js';
import { env } from '../config/env.js';

export function deriveStockStatus(quantity, threshold = env.lowStockThreshold) {
  if (quantity <= 0) return StockStatus.OUT_OF_STOCK;
  if (quantity < threshold) return StockStatus.LOW_STOCK;
  return StockStatus.IN_STOCK;
}

/** Store money as integer minor units (paise) — maps to Postgres BIGINT */
export const toMinorUnits = (amount) => Math.round(Number(amount) * 100);

export const fromMinorUnits = (minor) => ({
  amountMinor: minor,
  amount: minor / 100,
  formatted: `₹${(minor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
});

export const formatExpiry = (date) =>
  new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const daysUntil = (date) => {
  const ms = new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
};
