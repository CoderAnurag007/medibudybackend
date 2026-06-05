import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { UserRole } from '../constants/enums.js';
import { listDistributorsSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/distributors',
  authorize(UserRole.PHARMACIST, UserRole.ADMIN),
  validate(listDistributorsSchema),
  userController.listDistributors,
);

export default router;
