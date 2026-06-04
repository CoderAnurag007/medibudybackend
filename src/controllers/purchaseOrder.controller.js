import * as poService from '../services/purchaseOrder.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const result = await poService.listPurchaseOrders(req.query);
  sendSuccess(res, result.items, result.meta);
});

export const getById = asyncHandler(async (req, res) => {
  const order = await poService.getPurchaseOrderById(req.params.id);
  sendSuccess(res, { order });
});

export const create = asyncHandler(async (req, res) => {
  const order = await poService.createPurchaseOrder(req.body, req.user.id);
  sendSuccess(res, { order }, null, 201);
});

export const updateStatus = asyncHandler(async (req, res) => {
  const order = await poService.updatePurchaseOrderStatus(req.params.id, req.body.status);
  sendSuccess(res, { order });
});
