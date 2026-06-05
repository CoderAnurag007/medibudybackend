import { Router } from 'express';
import * as poController from '../controllers/purchaseOrder.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import {
  createPharmacyOrderSchema,
  listOrdersSchema,
  orderIdSchema,
  updateOrderStatusSchema,
} from '../validators/purchaseOrder.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listOrdersSchema), poController.listPharmacy);
router.get('/:id', validate(orderIdSchema), poController.getById);

router.post(
  '/',
  authorize(UserRole.PHARMACIST),
  validate(createPharmacyOrderSchema),
  poController.createPharmacy,
);

router.patch(
  '/:id/status',
  authorize(UserRole.ADMIN, UserRole.DISTRIBUTOR),
  validate(updateOrderStatusSchema),
  poController.updateStatus,
);

export default router;
