import mongoose from 'mongoose';
import { StockAdjustment } from '../models/StockAdjustment.js';
import { Medicine } from '../models/Medicine.js';
import { ApiError } from '../utils/ApiError.js';
import { AdjustmentType } from '../constants/enums.js';

export async function createStockAdjustment(body, userId) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const med = await Medicine.findById(body.medicineId).session(session);
    if (!med) throw ApiError.notFound('Medicine not found');

    const before = med.quantity;
    let delta = body.quantityDelta;

    if (body.adjustmentType === AdjustmentType.DECREASE && delta > 0) delta = -delta;
    if (body.adjustmentType === AdjustmentType.INCREASE && delta < 0) delta = Math.abs(delta);

    const after = Math.max(0, before + delta);
    const appliedDelta = after - before;

    med.quantity = after;
    await med.save({ session });

    const [record] = await StockAdjustment.create(
      [
        {
          medicineId: med._id,
          sku: med.sku,
          adjustmentType: body.adjustmentType,
          quantityBefore: before,
          quantityDelta: appliedDelta,
          quantityAfter: after,
          reason: body.reason ?? null,
          createdById: userId,
        },
      ],
      { session },
    );

    await session.commitTransaction();
    return {
      id: record._id,
      medicineId: med._id,
      sku: med.sku,
      quantityBefore: before,
      quantityDelta: appliedDelta,
      quantityAfter: after,
      stock: after,
    };
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
}

export async function listStockAdjustments({ page = 1, limit = 20, medicineId } = {}) {
  const filter = {};
  if (medicineId) filter.medicineId = medicineId;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    StockAdjustment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    StockAdjustment.countDocuments(filter),
  ]);

  return { items, meta: { page, limit, total } };
}
