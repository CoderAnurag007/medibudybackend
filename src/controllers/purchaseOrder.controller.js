import * as poService from '../services/purchaseOrder.service.js';
import { OrderType } from '../constants/enums.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const result = await poService.listPurchaseOrders(req.query, req.user);
  sendSuccess(res, result.items, result.meta);
});

export const listPharmacy = asyncHandler(async (req, res) => {
  const result = await poService.listPurchaseOrders(
    { ...req.query, orderType: OrderType.PHARMACY_ORDER },
    req.user,
  );
  sendSuccess(res, result.items, result.meta);
});

export const listProcurement = asyncHandler(async (req, res) => {
  const result = await poService.listPurchaseOrders(
    { ...req.query, orderType: OrderType.PROCUREMENT },
    req.user,
  );
  sendSuccess(res, result.items, result.meta);
});

export const getById = asyncHandler(async (req, res) => {
  const order = await poService.getPurchaseOrderById(req.params.id, req.user);
  sendSuccess(res, { order });
});

export const createProcurement = asyncHandler(async (req, res) => {
  const order = await poService.createProcurementOrder(req.body, req.user);
  sendSuccess(res, { order }, null, 201);
});

export const createPharmacy = asyncHandler(async (req, res) => {
  const orders = await poService.createPharmacyOrder(req.body, req.user);
  sendSuccess(res, { orders, order: orders[0] ?? null }, null, 201);
});

export const updateStatus = asyncHandler(async (req, res) => {
  const order = await poService.updatePurchaseOrderStatus(req.params.id, req.body.status, req.user);
  sendSuccess(res, { order });
});
