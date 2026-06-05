import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/summary', dashboardController.summary);
router.get('/recent-orders', dashboardController.recentOrders);
router.get('/received-orders', dashboardController.receivedOrders);
router.get('/procurement-orders', dashboardController.procurementOrders);
router.get('/expiry-alerts', dashboardController.expiryAlerts);

export default router;
