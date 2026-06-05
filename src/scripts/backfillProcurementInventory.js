/**
 * One-time repair: stock catalog from delivered procurement orders
 * whose custom lines never created Medicine records.
 *
 * Usage: npm run backfill:procurement-inventory
 */
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { OrderStatus, OrderType } from '../constants/enums.js';
import { applyProcurementDelivery } from '../services/purchaseOrder.service.js';

async function main() {
  await connectDb();

  const orders = await PurchaseOrder.find({
    orderType: OrderType.PROCUREMENT,
    status: OrderStatus.DELIVERED,
  });

  let repaired = 0;
  for (const order of orders) {
    const needsBackfill = order.items.some((i) => !i.medicineId);
    if (!needsBackfill) continue;
    await applyProcurementDelivery(order, { onlyUnlinkedItems: true });
    repaired += 1;
    console.log(`Backfilled inventory for ${order.orderNumber}`);
  }

  console.log(repaired ? `Done. Repaired ${repaired} order(s).` : 'No orders needed backfill.');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
