import { Router } from 'express';
import * as poController from '../controllers/purchaseOrder.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import {
  createOrderSchema,
  listOrdersSchema,
  orderIdSchema,
  updateOrderStatusSchema,
} from '../validators/purchaseOrder.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listOrdersSchema), poController.listProcurement);
router.get('/:id', validate(orderIdSchema), poController.getById);

router.post(
  '/',
  authorize(UserRole.ADMIN, UserRole.DISTRIBUTOR),
  validate(createOrderSchema),
  poController.createProcurement,
);

router.patch(
  '/:id/status',
  authorize(UserRole.ADMIN, UserRole.DISTRIBUTOR),
  validate(updateOrderStatusSchema),
  poController.updateStatus,
);

export default router;
