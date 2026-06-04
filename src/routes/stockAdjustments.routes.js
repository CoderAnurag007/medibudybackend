import { Router } from 'express';
import * as adjustmentController from '../controllers/stockAdjustment.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import { createAdjustmentSchema } from '../validators/stockAdjustment.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', adjustmentController.list);

router.post(
  '/',
  authorize(UserRole.ADMIN),
  validate(createAdjustmentSchema),
  adjustmentController.create,
);

export default router;
