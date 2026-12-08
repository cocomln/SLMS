# Smart Logistics Management System (SLMS)

An enterprise-grade commercial freight administrative web application built according to **Software Requirements Specification (SRS) v2.0**.

> **Administrative Scope Notice:** All declared capacities, recorded volumes, and utilization percentages in SLMS are **informational administrative estimates only** and are not safety-certified loading or transport calculations. SLMS does not perform GPS tracking, live route monitoring, dispatch coordination, or physical loading optimization.

---

## Key Features

- **Role-Based Authentication & Authorization (JWT + bcrypt):**
  - 4 roles: `Administrator`, `Logistics Manager`, `Inventory Manager`, and `General User`
  - Branch-scoped access control via `user_branch_access`
- **Enterprise Dashboard:**
  - KPI summaries (branches, fleet vehicles, cargo items, aggregate cargo volume, informational utilization)
  - Interactive Recharts visualizations (volume trends, cargo distribution by category, branch-wise capacity comparison)
  - Recent inventory records & real-time notifications feed
- **Branch Management:** Create, view, edit, deactivate, or safely delete commercial branches with branch-linked vehicle/cargo inspection.
- **Fleet Management:** Administrative vehicle records, declared capacities, availability/maintenance statuses, and registration/service tracking.
- **Cargo Records:** Manage cargo categories, package dimensions (`cm`), quantities, automatic cubic metre (`m³`) calculation, and deletion safeguards for `Assigned` records.
- **Informational Capacity Overview:** Interactive volumetric estimator and branch/vehicle capacity summaries with division-by-zero protection and threshold warnings.
- **Inventory History & Reports:** Filter historical cargo and vehicle/maintenance records by date range, branch, category, and status; export reports to **CSV** and **PDF**.
- **Real-Time Notifications (Socket.IO):** Live administrative alerts for record changes, maintenance reminders, permission updates, report exports, and administrator broadcasts.
- **User Management, Audit Logs & Settings:** Administrator tools to manage user accounts, assign roles/branches, inspect immutable audit logs, and configure alert thresholds.

---

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript, HTML5, CSS3, Tailwind CSS, React Router, Lucide React, Recharts, Socket.IO Client, jsPDF + jspdf-autotable
- **Backend:** Node.js, Express.js, REST APIs, Socket.IO, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, Express Rate Limit
- **Database:** PostgreSQL 18 (`slms_db`)

---

## Folder Structure

```text
smart-logistics-management-system/
├── client/
│   ├── src/
│   │   ├── components/         # Reusable UI (Modal, ConfirmDialog, StatCard, StatusBadge, ProtectedRoute)
│   │   ├── context/            # AuthContext & DataContext (API + Socket.IO state)
│   │   ├── layouts/            # DashboardLayout (Sidebar, Topbar, Search, Breadcrumbs, Notifications)
│   │   ├── pages/              # Login + all 11 sidebar module pages
│   │   ├── services/           # api.js (REST client) & mockData.js
│   │   ├── styles/             # Tailwind CSS & enterprise design tokens
│   │   └── utils/              # capacity.js, exportUtils.js (CSV/PDF), permissions.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/                 # env.js, db.js (PostgreSQL pool & transactions)
│   ├── controllers/            # Route handlers per module
│   ├── middleware/             # auth.js (JWT), authorize.js (RBAC), errorHandler.js
│   ├── routes/                 # /api/auth, /branches, /vehicles, /cargo-records, /capacity-summaries, /notifications, /reports, /users, /audit-logs, /settings
│   ├── scripts/                # initDb.js (schema + bcrypt seed), testApi.js
│   ├── services/               # capacityService.js, auditService.js, notificationService.js
│   ├── sockets/                # Socket.IO server with JWT handshake auth
│   ├── package.json
│   └── server.js
├── database/
│   ├── schema.sql              # Normalized 12+ table PostgreSQL schema with FKs & indexes
│   └── seed.sql                # Reference roles, branches, categories, and default settings
├── docs/
│   └── SLMS.postman_collection.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on Node `v24.16.0`) and **npm**
- **PostgreSQL** 15+ (configured for PostgreSQL 18 with database `slms_db`)
- **Git**

---

## Installation & Environment Setup

1. **Clone the repository** (if not already local):
   ```bash
   git clone https://github.com/cocomln/SLMS.git
   cd SLMS
   ```

2. **Create `.env` from `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with your local PostgreSQL password and a secure JWT secret:
   ```env
   PORT=5000
   NODE_ENV=development
   CLIENT_URL=http://localhost:5173

   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=slms_db
   DB_USER=postgres
   DB_PASSWORD=YOUR_LOCAL_POSTGRES_PASSWORD

   JWT_SECRET=replace_with_a_long_random_secret_string
   JWT_EXPIRES_IN=8h
   ```

3. **Install dependencies:**
   ```bash
   cd server
   npm install

   cd ../client
   npm install
   ```

---

## Database Setup (PostgreSQL)

Ensure the PostgreSQL service is running and database `slms_db` exists, then run:

```bash
cd server
npm run db:init
```

This creates all normalized tables (`roles`, `users`, `branches`, `user_branch_access`, `vehicles`, `cargo_categories`, `cargo_items`, `cargo_records`, `capacity_snapshots`, `maintenance_records`, `notifications`, `audit_logs`, `system_settings`) and seeds demo users with secure `bcrypt` hashes:

| Role | Email | Demo Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@slms.local` | `Admin@123` |
| **Logistics Manager** | `logistics@slms.local` | `Logistics@123` |
| **Inventory Manager** | `inventory@slms.local` | `Inventory@123` |
| **General User** | `viewer@slms.local` | `Viewer@123` |

---

## Running the Application

Start the backend and frontend in separate terminals:

**1. Start Backend (`http://localhost:5000`):**
```bash
cd server
npm run dev
```

**2. Start Frontend (`http://localhost:5173`):**
```bash
cd client
npm run dev
```

---

## API Endpoints Summary

| Endpoint Prefix | Purpose |
| :--- | :--- |
| `GET /api/health` | Server & PostgreSQL health check |
| `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Authentication & session profile |
| `GET/POST/PUT/PATCH/DELETE /api/branches` | Branch registry CRUD & status toggles |
| `GET/POST/PUT/PATCH/DELETE /api/vehicles` | Fleet management & maintenance records (`/maintenance`) |
| `GET/POST/PUT/DELETE /api/cargo-records` | Cargo record CRUD & categories (`/categories`) |
| `GET /api/capacity-summaries` | Informational branch & vehicle volumetric summaries |
| `GET/PATCH/POST /api/notifications` | Notification feed, read receipts, Admin broadcast |
| `POST /api/reports/log-export` | Log CSV/PDF report exports to audit trail |
| `GET/POST/PUT /api/users` | Admin user & branch access management (`/roles`) |
| `GET /api/audit-logs`, `GET/PUT /api/settings` | Audit log trail & system configuration |

---

## Testing

1. **Automated API & RBAC Test Suite** (requires backend running & DB initialized):
   ```bash
   cd server
   node scripts/testApi.js
   ```
2. **Postman:** Import `docs/SLMS.postman_collection.json` into Postman, run `Auth - Login (Admin)` to populate `{{token}}`, and execute all requests.
3. **Frontend Production Build Check:**
   ```bash
   cd client
   npm run build
   ```
