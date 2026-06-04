import { Router } from 'express';
import authRoutes from './auth.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import medicinesRoutes from './medicines.routes.js';
import purchaseOrdersRoutes from './purchaseOrders.routes.js';
import suppliersRoutes from './suppliers.routes.js';
import stockAdjustmentsRoutes from './stockAdjustments.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, service: 'medybuddy-api', version: '1.0.0' });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/medicines', medicinesRoutes);
router.use('/purchase-orders', purchaseOrdersRoutes);
router.use('/suppliers', suppliersRoutes);
router.use('/stock-adjustments', stockAdjustmentsRoutes);

export default router;
