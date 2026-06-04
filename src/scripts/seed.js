import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Medicine } from '../models/Medicine.js';
import { Supplier } from '../models/Supplier.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { StockAdjustment } from '../models/StockAdjustment.js';
import { UserRole, OrderStatus } from '../constants/enums.js';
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

  const medDocs = await Medicine.insertMany(
    medicines.map((m) => ({
      sku: m.sku,
      name: m.name,
      batchNumber: m.batch,
      category: m.cat,
      quantity: m.qty,
      priceMinor: toMinorUnits(m.price),
      expiryDate: new Date(m.exp),
      stockStatus: deriveStockStatus(m.qty),
      createdById: admin._id,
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

  const orders = [
    { num: 'ORD-9981', customer: 'City Medical Store', items: [{ med: 0, qty: 12 }], total: 8420, status: OrderStatus.DELIVERED },
    { num: 'ORD-9980', customer: 'Apollo Pharmacy #42', items: [{ med: 1, qty: 7 }], total: 3150, status: OrderStatus.IN_TRANSIT },
    { num: 'ORD-9979', customer: 'Green Cross Healthcare', items: [{ med: 4, qty: 23 }], total: 15800, status: OrderStatus.PROCESSING },
    { num: 'ORD-9978', customer: 'MedPlus – Sector 18', items: [{ med: 3, qty: 5 }], total: 2100, status: OrderStatus.PENDING },
  ];

  for (const o of orders) {
    const lineItems = o.items.map(({ med, qty }) => {
      const m = medDocs[med];
      return {
        medicineId: m._id,
        sku: m.sku,
        medicineName: m.name,
        quantity: qty,
        unitPriceMinor: m.priceMinor,
        lineTotalMinor: m.priceMinor * qty,
      };
    });
    const itemCount = lineItems.reduce((s, i) => s + i.quantity, 0);
    await PurchaseOrder.create({
      orderNumber: o.num,
      customerName: o.customer,
      supplierId: supplier._id,
      status: o.status,
      items: lineItems,
      itemCount,
      totalMinor: toMinorUnits(o.total),
      createdById: admin._id,
    });
  }

  console.log('\nSeed complete.\n');
  console.log('Demo accounts (password: password123):');
  users.forEach((u) => console.log(`  ${u.role.padEnd(12)} ${u.email}`));
  console.log(`\nMedicines: ${medDocs.length} | Suppliers: 1 | Orders: ${orders.length}\n`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
