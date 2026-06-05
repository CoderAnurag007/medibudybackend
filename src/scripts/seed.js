import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Medicine } from '../models/Medicine.js';
import { Supplier } from '../models/Supplier.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { StockAdjustment } from '../models/StockAdjustment.js';
import { UserRole, OrderStatus, OrderType } from '../constants/enums.js';
import { toMinorUnits, deriveStockStatus } from '../utils/stockStatus.js';

const DEMO_PASSWORD = 'password123';

const medicines = [
  { sku: 'MED-001', name: 'Amoxicillin 500mg', batch: 'AMX-442', qty: 2500, price: 85, exp: '2025-10-12', cat: 'Antibiotics' },
  { sku: 'MED-002', name: 'Paracetamol 650mg', batch: 'PAR-881', qty: 80, price: 22, exp: '2026-01-05', cat: 'Analgesics' },
  { sku: 'MED-003', name: 'Azithromycin 250mg', batch: 'AZI-009', qty: 0, price: 55, exp: '2024-11-20', cat: 'Antibiotics' },
  { sku: 'MED-004', name: 'Cetirizine 10mg', batch: 'CET-112', qty: 1200, price: 30, exp: '2026-08-15', cat: 'Antihistamines' },
  { sku: 'MED-005', name: 'Pantoprazole 40mg', batch: 'PAN-775', qty: 850, price: 45, exp: '2025-03-01', cat: 'Gastrointestinal' },
  { sku: 'MED-006', name: 'Metformin 500mg', batch: 'MET-331', qty: 320, price: 18, exp: '2026-06-30', cat: 'Antidiabetics' },
  { sku: 'MED-007', name: 'Atorvastatin 10mg', batch: 'ATO-654', qty: 45, price: 62, exp: '2025-09-10', cat: 'Cardiovascular' },
];

async function seed() {
  await mongoose.connect(env.mongodbUri);
  console.log('Seeding database…');

  await Promise.all([
    User.deleteMany({}),
    Medicine.deleteMany({}),
    Supplier.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    RefreshToken.deleteMany({}),
    StockAdjustment.deleteMany({}),
  ]);

  const passwordHash = await User.hashPassword(DEMO_PASSWORD);

  const users = await User.insertMany([
    { name: 'Dr. Ananya Sharma', email: 'pharmacist@medybudy.test', passwordHash, role: UserRole.PHARMACIST },
    { name: 'Raj Warehouse', email: 'admin@medybudy.test', passwordHash, role: UserRole.ADMIN },
    { name: 'Supply Chain Co', email: 'distributor@medybudy.test', passwordHash, role: UserRole.DISTRIBUTOR },
  ]);

  const admin = users.find((u) => u.role === UserRole.ADMIN);
  const distributor = users.find((u) => u.role === UserRole.DISTRIBUTOR);
  const pharmacist = users.find((u) => u.role === UserRole.PHARMACIST);

  const medDocs = await Medicine.insertMany(
    medicines.map((m, i) => ({
      sku: m.sku,
      name: m.name,
      batchNumber: m.batch,
      category: m.cat,
      quantity: m.qty,
      priceMinor: toMinorUnits(m.price),
      expiryDate: new Date(m.exp),
      stockStatus: deriveStockStatus(m.qty),
      createdById: i < 4 ? distributor._id : admin._id,
      distributorId: i < 4 ? distributor._id : null,
    })),
  );

  const [supplier] = await Supplier.insertMany([
    {
      code: 'SUP-APOLLO',
      name: 'Apollo Wholesale',
      contactEmail: 'orders@apollo-wholesale.test',
      contactPhone: '+91-9876543210',
      address: 'Sector 18, Noida',
    },
  ]);

  const pharmacyOrders = [
    { num: 'PHO-10001', customer: pharmacist.name, items: [{ med: 1, qty: 7 }], total: 3150, status: OrderStatus.PENDING },
    { num: 'PHO-10002', customer: pharmacist.name, items: [{ med: 3, qty: 5 }], total: 2100, status: OrderStatus.ACCEPTED },
  ];

  for (const o of pharmacyOrders) {
    const lineItems = o.items.map(({ med, qty }) => {
      const m = medDocs[med];
      return {
        medicineId: m._id,
        sku: m.sku,
        medicineName: m.name,
        batchNumber: m.batchNumber,
        quantity: qty,
        unitPriceMinor: m.priceMinor,
        lineTotalMinor: m.priceMinor * qty,
      };
    });
    const itemCount = lineItems.reduce((s, i) => s + i.quantity, 0);
    await PurchaseOrder.create({
      orderNumber: o.num,
      orderType: OrderType.PHARMACY_ORDER,
      customerName: o.customer,
      distributorId: distributor._id,
      status: o.status,
      items: lineItems,
      itemCount,
      totalMinor: toMinorUnits(o.total),
      createdById: pharmacist._id,
      createdByRole: UserRole.PHARMACIST,
    });
  }

  const procurementOrders = [
    { num: 'PO-10001', items: [{ med: 0, qty: 50 }], total: 4250, status: OrderStatus.PENDING },
  ];

  for (const o of procurementOrders) {
    const lineItems = o.items.map(({ med, qty }) => {
      const m = medDocs[med];
      return {
        medicineId: m._id,
        sku: m.sku,
        medicineName: m.name,
        batchNumber: m.batchNumber,
        quantity: qty,
        unitPriceMinor: m.priceMinor,
        lineTotalMinor: m.priceMinor * qty,
      };
    });
    const itemCount = lineItems.reduce((s, i) => s + i.quantity, 0);
    await PurchaseOrder.create({
      orderNumber: o.num,
      orderType: OrderType.PROCUREMENT,
      customerName: distributor.name,
      supplierId: supplier._id,
      distributorId: distributor._id,
      status: o.status,
      items: lineItems,
      itemCount,
      totalMinor: toMinorUnits(o.total),
      createdById: distributor._id,
      createdByRole: UserRole.DISTRIBUTOR,
    });
  }

  console.log('\nSeed complete.\n');
  console.log('Demo accounts (password: password123):');
  users.forEach((u) => console.log(`  ${u.role.padEnd(12)} ${u.email}`));
  console.log(`\nMedicines: ${medDocs.length} | Suppliers: 1 | Pharmacy orders: ${pharmacyOrders.length} | PO: ${procurementOrders.length}\n`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
