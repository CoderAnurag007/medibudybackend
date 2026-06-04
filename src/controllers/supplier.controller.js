import * as supplierService from '../services/supplier.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const result = await supplierService.listSuppliers(req.query);
  sendSuccess(res, result.items, result.meta);
});

export const create = asyncHandler(async (req, res) => {
  const supplier = await supplierService.createSupplier(req.body);
  sendSuccess(res, { supplier }, null, 201);
});

export const getById = asyncHandler(async (req, res) => {
  const supplier = await supplierService.getSupplierById(req.params.id);
  sendSuccess(res, { supplier });
});
