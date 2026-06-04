import { Router } from 'express';
import * as supplierController from '../controllers/supplier.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import { createSupplierSchema, supplierIdSchema } from '../validators/supplier.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', supplierController.list);
router.get('/:id', validate(supplierIdSchema), supplierController.getById);

router.post(
  '/',
  authorize(UserRole.ADMIN),
  validate(createSupplierSchema),
  supplierController.create,
);

export default router;
