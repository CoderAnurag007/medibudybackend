import { Router } from 'express';
import * as medicineController from '../controllers/medicine.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import {
  createMedicineSchema,
  listMedicinesSchema,
  medicineIdSchema,
  updateMedicineSchema,
} from '../validators/medicine.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listMedicinesSchema), medicineController.list);
router.get('/:id', validate(medicineIdSchema), medicineController.getById);

router.post(
  '/',
  authorize(UserRole.ADMIN, UserRole.DISTRIBUTOR),
  validate(createMedicineSchema),
  medicineController.create,
);

router.patch(
  '/:id',
  authorize(UserRole.ADMIN),
  validate(updateMedicineSchema),
  medicineController.update,
);

router.delete(
  '/:id',
  authorize(UserRole.ADMIN),
  validate(medicineIdSchema),
  medicineController.remove,
);

export default router;
