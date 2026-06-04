import * as dashboardService from '../services/dashboard.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const summary = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getDashboardSummary();
  sendSuccess(res, data);
});

export const recentOrders = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getRecentOrders(limit);
  sendSuccess(res, { orders: data });
});

export const expiryAlerts = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getExpiryAlerts(limit);
  sendSuccess(res, { alerts: data });
});
