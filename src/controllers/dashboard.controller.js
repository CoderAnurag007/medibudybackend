import * as dashboardService from '../services/dashboard.service.js';
import { OrderType } from '../constants/enums.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const summary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardSummary(req.user);
  sendSuccess(res, data);
});

export const recentOrders = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getRecentOrders(limit, req.user, req.query.orderType);
  sendSuccess(res, { orders: data });
});

export const receivedOrders = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getRecentOrders(limit, req.user, OrderType.PHARMACY_ORDER);
  sendSuccess(res, { orders: data });
});

export const procurementOrders = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getRecentOrders(limit, req.user, OrderType.PROCUREMENT);
  sendSuccess(res, { orders: data });
});

export const expiryAlerts = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const data = await dashboardService.getExpiryAlerts(limit, req.user);
  sendSuccess(res, { alerts: data });
});
