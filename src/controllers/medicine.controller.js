import * as medicineService from '../services/medicine.service.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const result = await medicineService.listMedicines(req.query, req.user);
  sendSuccess(res, result.items, result.meta);
});

export const getById = asyncHandler(async (req, res) => {
  const item = await medicineService.getMedicineById(req.params.id);
  sendSuccess(res, { item });
});

export const create = asyncHandler(async (req, res) => {
  const item = await medicineService.createMedicine(req.body, req.user);
  sendSuccess(res, { item }, null, 201);
});

export const update = asyncHandler(async (req, res) => {
  const item = await medicineService.updateMedicine(req.params.id, req.body);
  sendSuccess(res, { item });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await medicineService.deleteMedicine(req.params.id);
  sendSuccess(res, result);
});
