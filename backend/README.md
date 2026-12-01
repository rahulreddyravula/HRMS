# PeopleHub – HRMS Backend API

PeopleHub is a production-oriented Human Resource Management System (HRMS) backend built with **Node.js**, **Express.js (ES Modules)**, **MongoDB Community Server**, and **Mongoose**. It uses a modular monolithic architecture (`Routes → Middleware → Controllers → Services → Repositories → Models`), HttpOnly cookie-based JWT authentication, role-based access control (`admin`, `hr`, `manager`, `employee`), Zod request validation, and MongoDB aggregation pipelines for dashboards and reports.

---

## 1. Technology Stack

- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js (`^4.21.2`)
- **Database:** MongoDB Community Server (Local) managed with MongoDB Compass
- **ODM:** Mongoose (`^8.9.5`)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) in `HttpOnly` cookies
- **Password Hashing:** `bcryptjs`
- **Validation:** `zod`
- **Security:** `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, custom NoSQL query sanitization
- **Development:** `nodemon`, `dotenv`

---

## 2. Prerequisites

- **Node.js** v18+ (verified on v26.13.1)
- **npm** v9+
- **MongoDB Community Server** running locally on `127.0.0.1:27017`
- **MongoDB Compass** (optional GUI for inspecting collections, documents, and indexes)
- **Postman** (optional, for importing the included API collection)

---

## 3. Installation Steps

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create your `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Update `JWT_SECRET` (at least 16 characters; 64-character hex recommended) and `SEED_ADMIN_PASSWORD` in `.env`. Never commit `.env` to GitHub.

4. Seed the initial administrator account:
   ```bash
   npm run seed:admin
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

The API will be available at `http://127.0.0.1:5000/api/v1`.

---

## 4. Environment Variables

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | HTTP server port | `5000` |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `MONGODB_URI` | Local MongoDB connection string (Atlas `mongodb+srv://` is blocked) | `mongodb://127.0.0.1:27017/peoplehub` |
| `CLIENT_URL` | Allowed frontend origin for CORS with credentials | `http://localhost:5173` |
| `JWT_SECRET` | Secret key for signing JWT tokens (min 16 chars) | `<64-char-random-hex>` |
| `JWT_EXPIRES_IN` | JWT & cookie lifetime | `1d` |
| `ORG_TIMEZONE` | Organization timezone for attendance `dateKey` calculation | `Asia/Kolkata` |
| `WORK_START_HOUR` | Shift start hour (used for `present` vs `late` check-in status) | `9` |
| `WORK_START_MINUTE` | Shift start minute | `30` |
| `SEED_ADMIN_EMAIL` | Initial admin email used by `npm run seed:admin` | `admin@peoplehub.local` |
| `SEED_ADMIN_PASSWORD` | Initial admin password used by `npm run seed:admin` (min 8 chars) | *(set in `.env`)* |
| `SEED_ADMIN_FIRST_NAME` | Admin profile first name | `System` |
| `SEED_ADMIN_LAST_NAME` | Admin profile last name | `Administrator` |

---

## 5. MongoDB Compass Setup

1. Ensure **MongoDB Community Server** is running locally on port `27017`.
2. Open **MongoDB Compass**.
3. Click **New Connection** and enter:
   ```
   mongodb://127.0.0.1:27017/peoplehub
   ```
4. Click **Save & Connect**.
5. Run `npm run seed:admin` (or start making API requests). MongoDB automatically creates the `peoplehub` database and its collections as soon as documents are inserted:
   - `users` (unique index on `email`)
   - `employees` (unique indexes on `employeeCode`, `userId`; indexes on `departmentId`, `reportingManagerId`)
   - `departments` (unique index on `normalizedName`)
   - `attendances` (unique compound index on `{ employeeId: 1, dateKey: 1 }`)
   - `leaves` (compound index on `{ employeeId: 1, status: 1 }`)
   - `notifications` (compound index on `{ recipientId: 1, createdAt: -1 }`)
   - `auditlogs` (indexes on `{ createdAt: -1 }`, `{ actorId: 1, createdAt: -1 }`)
   - `counters` (atomic sequential counter for `EMP-XXXX` employee codes)
6. In MongoDB Compass, click the **`peoplehub`** database in the left sidebar to browse documents, filter queries, and verify indexes under each collection's **Indexes** tab.

### Optional: Enabling MongoDB Transactions (Single-Node Replica Set)

PeopleHub automatically detects whether MongoDB is running as a **replica set** or **standalone server**:
- On a **replica set**, multi-document operations (creating `User` + `Employee`, approving/cancelling leaves with leave balance updates, deactivating employees) run inside true **ACID MongoDB transactions**.
- On a **standalone** local MongoDB Community Server, PeopleHub safely falls back to atomic conditional updates so every feature works out of the box without errors.

To enable ACID transactions locally on Windows:
1. Open your MongoDB `mongod.cfg` file and add:
   ```yaml
   replication:
     replSetName: "rs0"
   ```
2. Restart the MongoDB service.
3. Run once in `mongosh`:
   ```javascript
   rs.initiate()
   ```
4. Update `MONGODB_URI` if needed (`mongodb://127.0.0.1:27017/peoplehub?replicaSet=rs0`).

---

## 6. Development Commands

```bash
npm run dev         # Start development server with Nodemon
npm start           # Start production server with Node.js
npm run seed:admin  # Create initial Admin user, Administration dept, and EMP-0001 profile
npm run test:e2e    # Run full end-to-end API verification suite against local MongoDB
```

---

## 7. Initial Admin Seeding

Admin accounts cannot be created via public registration. Configure `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` and run:

```bash
npm run seed:admin
```

The seed script is idempotent: if the admin email already exists, it exits cleanly without modifying the existing record.

---

## 8. Folder Structure

```
backend/
├── docs/
│   └── PeopleHub.postman_collection.json
├── src/
│   ├── config/
│   │   ├── database.js
│   │   └── environment.js
│   ├── database/
│   │   └── seedAdmin.js
│   ├── middleware/
│   │   ├── authenticate.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── rateLimiter.js
│   │   ├── sanitize.js
│   │   └── validate.js
│   ├── modules/
│   │   ├── attendance/
│   │   ├── audit/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── departments/
│   │   ├── employees/
│   │   ├── leaves/
│   │   ├── notifications/
│   │   ├── reports/
│   │   └── users/
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── ApiResponse.js
│   │   ├── asyncHandler.js
│   │   ├── commonSchemas.js
│   │   ├── dateUtils.js
│   │   ├── generateEmployeeCode.js
│   │   └── transaction.js
│   ├── app.js
│   └── server.js
├── tests/
│   └── e2e.verify.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## 9. Authentication & Security

- **Passwords & Secret Entropy:** Passwords require at least 8 characters with uppercase, lowercase, numeric, and special characters (hashed via `bcryptjs`, cost `12`). `JWT_SECRET` must be at least 32 characters and non-placeholder. Passwords are excluded from queries (`select: false`) and stripped in `toJSON`.
- **JWT + HttpOnly Cookies & Server-Side Revocation:** JWTs use explicit `HS256`, `iss` (`peoplehub-api`), `aud` (`peoplehub-client`), and unique `jti` claims stored in `HttpOnly`, `SameSite` cookies (`Strict` in production, `Lax` in dev; `Secure: true` in production). Logging out or changing password immediately revokes the `jti` in `revokedtokens` (auto-cleaned by a MongoDB TTL index).
- **CSRF & CORS Defense:** State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) are protected by `csrfOriginGuard` (validating `Sec-Fetch-Site` and `Origin`/`Referer` against `CLIENT_URL` allowlist), `enforceJsonContentType` (`application/json`), and strict CORS origin callbacks.
- **Brute-Force & Timing Attack Mitigation:** `express-rate-limit` keys login attempts by `IP + email` alongside per-account 5-attempt lockout (15-minute cooldown) and constant-time dummy `bcrypt.compare` on unknown emails.
- **Injection, HPP & Mass-Assignment Protection:** Custom recursive sanitization strips `$` operators, dotted keys, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) with a max nesting depth of `10`. HTTP Parameter Pollution (`hppGuard`) rejects duplicated query parameters, and `.strict()` Zod body schemas reject unexpected fields.
- **Security Headers & Cache Control:** Configured with `helmet` (CSP `default-src 'none'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, HSTS in production), disabled `X-Powered-By` and `ETag`, `X-Request-Id` correlation headers, and `Cache-Control: no-store` on `/auth`, `/users`, and `/audit-logs`.
- **Inactive Accounts & Audit Logging:** Deactivated users (`isActive: false`) and inactive/terminated employees are blocked immediately. Security events and RBAC `403` denials are recorded in `auditlogs`.

---

## 10. Role Permissions

| Capability | `admin` | `hr` | `manager` | `employee` |
|---|---|---|---|---|
| Login / Logout / Me / Change Password | Yes | Yes | Yes | Yes |
| Create Admin User | Yes | No | No | No |
| Manage Users (Activate/Deactivate) | Yes | Non-admin | No | No |
| Change User Role | Yes | No | No | No |
| Create / Update / Deactivate Employees | Yes | Yes | No | No |
| List Employees | All | All | Direct reports + self | No (`403`) |
| View Single Employee | Any | Any | Direct reports + self | Own only |
| Manage Departments (Create/Edit/Deactivate/Head) | Yes | Yes | No | No |
| View Departments | Yes | Yes | Yes | Yes |
| Attendance Check-in / Check-out / My History | Yes | Yes | Yes | Yes |
| View Team / All Attendance | All | All | Direct reports + self | Own only |
| Correct Attendance Records | Yes | Yes | No | No |
| Apply Leave / Cancel Own Pending or Future Leave | Yes | Yes | Yes | Yes |
| Approve / Reject Leave Requests | All (not self) | All (not self) | Direct reports only | No (`403`) |
| Dashboards | Admin, HR, Mgr, Emp | HR, Mgr, Emp | Mgr, Emp | Emp |
| Reports | All | All | Attendance & Leaves (Team) | No (`403`) |
| Notifications (Own) | Yes | Yes | Yes | Yes |

---

## 11. API Endpoint Documentation

**Base URL:** `http://127.0.0.1:5000/api/v1`

### Standard Response Envelopes

**Success:**
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

**Error:**
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": []
}
```

### Health
- `GET /health` – Server and MongoDB connection status

### Authentication (`/auth`)
- `POST /auth/login` – Authenticate with `{ email, password }` (sets HttpOnly cookie)
- `POST /auth/logout` – Clear auth cookie
- `GET /auth/me` – Current authenticated user and linked employee profile
- `POST /auth/change-password` – Change password (`{ currentPassword, newPassword }`)
- `POST /auth/forgot-password` – Request password reset token (`{ email }`)
- `POST /auth/reset-password` – Reset password (`{ token, newPassword }`)

### Users (`/users`)
- `GET /users` – List user accounts (`admin`, `hr`)
- `GET /users/:id` – Get user account and linked employee (`admin`, `hr`)
- `PATCH /users/:id/status` – Activate/deactivate account `{ isActive }` (`admin`, `hr`)
- `PATCH /users/:id/role` – Update user role `{ role }` (`admin`)

### Employees (`/employees`)
- `GET /employees` – List employees with `search`, `departmentId`, `designation`, `employmentStatus`, `page`, `limit`, `sortBy`, `sortOrder`
- `POST /employees` – Create user + employee profile (`admin`, `hr`)
- `GET /employees/:id` – Get employee details
- `PATCH /employees/:id` – Update employee details (`admin`, `hr`)
- `DELETE /employees/:id` – Deactivate employee (`?permanent=true` allowed only if no attendance/leave history exists)

### Departments (`/departments`)
- `GET /departments` – List departments (`page`, `limit`, `search`, `isActive`)
- `POST /departments` – Create department (`admin`, `hr`)
- `GET /departments/:id` – Department details + active employee count
- `PATCH /departments/:id` – Update department (`admin`, `hr`)
- `PATCH /departments/:id/head` – Assign/clear department head (`admin`, `hr`)
- `GET /departments/:id/employees` – List employees in department (`admin`, `hr`, `manager`)
- `DELETE /departments/:id` – Deactivate department (`admin`, `hr`)

### Attendance (`/attendance`)
- `POST /attendance/check-in` – Daily check-in (one per employee per `dateKey` in `ORG_TIMEZONE`)
- `PATCH /attendance/check-out` – Daily check-out (computes `totalWorkingMinutes`)
- `GET /attendance/my` – Own attendance history (`month`, `year`, `startDate`, `endDate`, `status`, `page`, `limit`)
- `GET /attendance` – Attendance list for `admin`, `hr`, `manager`
- `GET /attendance/:id` – Single attendance record
- `PATCH /attendance/:id` – Authorized attendance correction (`admin`, `hr`)

### Leaves (`/leaves`)
- `POST /leaves` – Apply for `Casual Leave`, `Sick Leave`, or `Earned Leave`
- `GET /leaves/my` – Own leave requests and current `leaveBalance`
- `GET /leaves` – Leave requests list (`admin`, `hr`, `manager`)
- `GET /leaves/:id` – Single leave request details
- `PATCH /leaves/:id/approve` – Approve pending leave and deduct balance once
- `PATCH /leaves/:id/reject` – Reject pending leave
- `PATCH /leaves/:id/cancel` – Cancel pending/approved leave (restores balance if approved)

### Dashboards (`/dashboard`)
- `GET /dashboard/admin` – Organization overview (`admin`)
- `GET /dashboard/hr` – HR & department metrics (`admin`, `hr`)
- `GET /dashboard/manager` – Direct reports team size, attendance, pending leaves (`admin`, `hr`, `manager`)
- `GET /dashboard/employee` – Personal profile, today's attendance, history, leave balance (`all authenticated`)

### Notifications (`/notifications`)
- `GET /notifications` – List notifications for authenticated user + `unreadCount`
- `PATCH /notifications/:id/read` – Mark notification as read
- `PATCH /notifications/read-all` – Mark all notifications as read

### Reports (`/reports`)
- `GET /reports/attendance` – Aggregated attendance summary (`admin`, `hr`, `manager`)
- `GET /reports/employees` – Aggregated headcount by status, department, designation (`admin`, `hr`)
- `GET /reports/leaves` – Aggregated leave statistics (`admin`, `hr`, `manager`)

### Audit Logs (`/audit-logs`)
- `GET /audit-logs` – Paginated security and administrative audit trail (`admin` only)

---

## 12. Testing Instructions

### Automated End-to-End Verification
Run the built-in verification suite (requires local MongoDB running and admin seeded):
```bash
npm run seed:admin
npm run test:e2e
```

### Postman Collection
1. Open **Postman**.
2. Click **Import** and select `backend/docs/PeopleHub.postman_collection.json`.
3. Ensure the server is running (`npm run dev`).
4. Run **02. Authentication → Admin Login** first — Postman's Cookie Jar automatically stores the `HttpOnly` `peoplehub_token` cookie for subsequent requests.
5. Execute requests across Departments, Employees, Attendance, Leaves, Dashboards, Notifications, and Reports.
