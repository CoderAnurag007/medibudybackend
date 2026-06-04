# MedyBudy API

Node.js + Express + MongoDB backend for the **MedyBudy** UI (`sample_ul/MedyBudy.jsx`).

## UI analysis → API mapping

| UI flow | Frontend behavior | Backend endpoints |
|--------|-------------------|-------------------|
| Role selection | `pharmacist`, `admin`, `distributor` | Stored on `users.role`; login can enforce role match |
| Sign up | name, email, password, confirm | `POST /api/v1/auth/register` |
| Sign in | email, password + selected role | `POST /api/v1/auth/login` |
| Session | `localStorage` token + `expiresAt` | JWT access + refresh; `session` object matches UI shape |
| Dashboard KPIs | inventory count, active orders, low stock | `GET /api/v1/dashboard/summary` |
| Recent orders | ORD-*, customer, items, ₹ value, badge | `GET /api/v1/dashboard/recent-orders` |
| Expiry watch | name, batch, days, stock | `GET /api/v1/dashboard/expiry-alerts` |
| Inventory table | SKU, name, batch, stock, price, status, exp | `GET /api/v1/medicines` (+ CRUD for admin) |
| New purchase order | quick action | `POST /api/v1/purchase-orders` |
| Stock adjustment | quick action | `POST /api/v1/stock-adjustments` |
| Add supplier | quick action | `POST /api/v1/suppliers` |

## Postgres migration–friendly design

Collections are modeled like relational tables:

| Mongo collection | Future Postgres table | Notes |
|-----------------|----------------------|--------|
| `users` | `users` | UUID `id`, unique `email`, enum `role` |
| `refresh_tokens` | `refresh_tokens` | FK `user_id`, hashed token |
| `medicines` | `medicines` | Money as `price_minor` BIGINT |
| `suppliers` | `suppliers` | |
| `purchase_orders` | `purchase_orders` + `purchase_order_items` | Line items can be split to child table on migration |
| `stock_adjustments` | `stock_adjustments` | Audit trail for quantity changes |

Conventions:

- **UUID strings** instead of ObjectIds → `UUID PRIMARY KEY`
- **Foreign keys** as plain strings (`userId`, `medicineId`, `supplierId`)
- **Money** in integer minor units (paise) — never floats
- **Enums** as short strings → `CHECK` or Postgres `ENUM`
- **Timestamps** `createdAt` / `updatedAt` on all documents
- **Soft delete** on medicines via `isActive`

## Quick start

```bash
cd backend
cp .env.example .env
# Edit JWT secrets (32+ chars) and MONGODB_URI
npm install
npm run seed
npm run dev
```

API base: `http://localhost:5000/api/v1`

### Demo credentials (after seed)

| Role | Email | Password |
|------|-------|----------|
| Pharmacist | pharmacist@medybudy.test | password123 |
| Admin | admin@medybudy.test | password123 |
| Distributor | distributor@medybudy.test | password123 |

## API reference

### Auth

```
POST /auth/register   { name, email, password, role }
POST /auth/login      { email, password, role? }
POST /auth/refresh    { refreshToken }
POST /auth/logout     { refreshToken? }
GET  /auth/me         Authorization: Bearer <accessToken>
```

Login/register response:

```json
{
  "success": true,
  "data": {
    "user": { "id", "email", "name", "role" },
    "session": {
      "token": "<access JWT>",
      "refreshToken": "...",
      "expiresAt": 1730000000000,
      "email": "...",
      "role": "admin",
      "name": "..."
    }
  }
}
```

Wire the UI `saveSession()` to use `data.session` from the API.

### Dashboard (authenticated)

```
GET /dashboard/summary
GET /dashboard/recent-orders?limit=10
GET /dashboard/expiry-alerts?limit=10
```

### Medicines

```
GET    /medicines?page=1&limit=20&search=&category=&minStock=&stockStatus=
GET    /medicines/:id
POST   /medicines          (admin)
PATCH  /medicines/:id      (admin)
DELETE /medicines/:id      (admin, soft delete)
```

### Purchase orders

```
GET   /purchase-orders?page=1&status=pending
GET   /purchase-orders/:id
POST  /purchase-orders     { customerName, supplierId?, items: [{ medicineId, quantity }], notes? }
PATCH /purchase-orders/:id/status   { status }
```

Roles: create/update — `admin`, `distributor`. List/get — all authenticated roles.

### Suppliers

```
GET  /suppliers
POST /suppliers   (admin)
GET  /suppliers/:id
```

### Stock adjustments

```
GET  /stock-adjustments
POST /stock-adjustments   (admin)  { medicineId, adjustmentType, quantityDelta, reason? }
```

## Role permissions

| Action | pharmacist | admin | distributor |
|--------|:----------:|:-----:|:-----------:|
| View dashboard / inventory | ✓ | ✓ | ✓ |
| Manage medicines | | ✓ | |
| Purchase orders | | ✓ | ✓ |
| Suppliers / stock adjustments | | ✓ | |

## Project structure

```
backend/src/
  config/       env, database
  constants/    enums (Postgres-ready)
  models/       Mongoose schemas + postgresFriendly plugin
  middleware/   auth, validation, errors
  validators/   Zod schemas
  services/     business logic
  controllers/  HTTP handlers
  routes/       Express routers
  scripts/      seed.js
```

## Connect the React UI

1. Set `VITE_API_URL=http://localhost:5000/api/v1` in the UI project.
2. Replace mock `saveSession` / `setTimeout` in `LoginSignupScreen` with `fetch(`${API}/auth/login`)` or `register`.
3. Pass `Authorization: Bearer ${session.token}` on dashboard and inventory requests.
4. Map `GET /medicines` response fields directly (`id`, `name`, `batch`, `stock`, `price`, `status`, `statusText`, `exp`).
