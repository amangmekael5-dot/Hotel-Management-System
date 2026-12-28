# Aurelia Grand — Professional Hotel Management System

A complete, modern, responsive, full-stack Hotel Management System built with **React + Vite + Tailwind CSS**, **Node.js + Express.js**, and **MySQL / MariaDB**.

Designed with a luxury **obsidian black sidebar**, **gold & yellow accents**, and a **crisp white dashboard** across desktop, tablet, and mobile viewports.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, Recharts, Lucide React, Axios
- **Backend:** Node.js, Express.js, JWT, Bcryptjs, Multer, Helmet, CORS, Express Rate Limit, PDFKit, ExcelJS
- **Database:** MySQL / MariaDB (13 normalized tables with foreign keys and indexes)

---

## Project Structure

```text
hotel-management-system/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── public/              # logo.png, images/, rooms/
│   └── src/
│       ├── components/      # common/, layout/, dashboard/
│       ├── context/         # AuthContext, ToastContext
│       ├── pages/           # auth/, Dashboard, Rooms, Reservations, Guests, Payments, Reports, Settings
│       ├── services/        # REST API service modules
│       └── utils/           # Currency, date & status formatters
├── server/                  # Node.js + Express REST API
│   ├── config/              # MySQL2 connection pool
│   ├── controllers/         # auth, room, reservation, guest, payment, report, settings
│   ├── middleware/          # JWT auth, RBAC authorize, Multer upload, error handler
│   ├── routes/              # Modular Express route definitions
│   ├── services/            # Transactional pricing & double-booking validation
│   ├── uploads/             # Uploaded room photos & hotel logos
│   ├── utils/               # Helpers, audit logger, initDb.js
│   ├── app.js
│   └── server.js
├── database/
│   ├── schema.sql           # 13 normalized MySQL tables
│   └── seed.sql             # Sample data (roles, users, rooms, guests, bookings, payments, invoices)
├── .env                     # Environment variables
└── package.json             # Root convenience scripts
```

---

## Database Schema (13 Normalized Tables)

1. `roles` — RBAC role definitions & JSON permission matrices
2. `users` — Staff accounts with bcrypt password hashes & password reset tokens
3. `room_types` — Room categories, base prices, capacities, amenities
4. `rooms` — Room inventory, floor, pricing, status, uploaded photos
5. `guests` — Guest profiles, ID details, VIP flags, loyalty points
6. `reservations` — Bookings, dates, nights, taxes, service charges, totals, check-in/out timestamps
7. `reservation_guests` — Additional occupants join table
8. `services` — Hotel add-on services catalog (dining, spa, shuttle, etc.)
9. `reservation_services` — Extra services billed to reservations
10. `payments` — Full & partial receipts, methods, statuses, references
11. `invoices` — Synchronized reservation invoices & remaining balance tracking
12. `hotel_settings` — Hotel profile, logo, currency, tax & service charge rates
13. `audit_logs` — Action history log for accountability

---

## Local Setup & Commands

### 1. Start MySQL / MariaDB
Ensure MySQL or MariaDB (e.g., via XAMPP Control Panel) is running on `127.0.0.1:3306`.

### 2. Configure `.env`
Verify database credentials in `.env` at the project root:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=hotel_management_system
```

### 3. Install Dependencies (if not already installed)
```bash
npm --prefix server install
npm --prefix client install
```

### 4. Initialize & Seed Database
Run the automated initializer (executes `schema.sql`, `seed.sql`, and generates fresh bcrypt hashes for demo accounts):
```bash
npm run db:init
```
*(Or import `database/schema.sql` and `database/seed.sql` manually in phpMyAdmin / MySQL CLI.)*

### 5. Run the Backend & Frontend
Open two terminals at the project root:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
npm run dev:server
```

**Terminal 2 — Frontend App (`http://localhost:5173`):**
```bash
npm run dev:client
```

### 6. Production Client Build
```bash
npm run build:client
```

---

## Demo Staff Accounts

All seeded accounts use the password **`Admin@123`**:

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Administrator** | `admin@aureliagrand.com` | Full access (settings, users, roles, audit logs) |
| **Hotel Manager** | `manager@aureliagrand.com` | Rooms, reservations, guests, payments, reports, audit logs |
| **Receptionist** | `frontdesk@aureliagrand.com` | Front desk bookings, check-in/out, guests, collecting payments |
| **Accountant** | `accounts@aureliagrand.com` | Payments, invoices, refunds, financial & exportable reports |

---

## Key Features Implemented

- **Authentication & RBAC:** Login with Remember Me, Register, Forgot/Reset Password, password visibility toggle, change password, role-based API & UI permissions.
- **Live Dashboard:** Real-time MySQL KPI cards, Revenue/Bookings toggle chart, Room Status donut chart, Recent Reservations table, Quick Actions banner.
- **Room Management:** Full CRUD, room types CRUD, Multer image uploads, search, status/type filtering, pagination, room details modal with reservation history.
- **Reservation Management:** Full CRUD, live server-side availability check preventing overlapping confirmed/active bookings inside SQL transactions (`FOR UPDATE`), automatic night/tax/service charge calculation, extra services attachment, check-in, check-out, confirm, and cancel workflows.
- **Guest Management:** Full CRUD, VIP status flag, loyalty points, search & VIP filtering, guest profile modal with booking & check-in/out history.
- **Payment Management:** Record full or partial payments, automatic remaining balance & invoice status sync, edit/delete transactions, **printable receipts**.
- **Reports & Exports:** Daily/Monthly/Yearly revenue, Occupancy, Booking, Guest, and Payment reports with live charts plus real **PDF (`pdfkit`)** and **Excel (`.xlsx` via `exceljs`)** exports.
- **Settings:** Hotel branding & logo upload, currency/tax/service charge rates, extra services catalog, staff user management, interactive role permissions matrix, profile/password security, and audit log viewer.
