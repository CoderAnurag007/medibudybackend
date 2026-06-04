import * as adjustmentService from '../services/stockAdjustment.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const adjustment = await adjustmentService.createStockAdjustment(req.body, req.user.id);
  sendSuccess(res, { adjustment }, null, 201);
});

export const list = asyncHandler(async (req, res) => {
  const result = await adjustmentService.listStockAdjustments(req.query);
  sendSuccess(res, result.items, result.meta);
});
