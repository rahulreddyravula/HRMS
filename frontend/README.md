# PeopleHub – HRMS Frontend

PeopleHub is a responsive, enterprise Human Resource Management System (HRMS) web application built with **React.js (JavaScript)**, **Vite**, **Tailwind CSS**, **Redux Toolkit**, **TanStack React Query**, **React Hook Form + Zod**, **Recharts**, and **Axios**.

---

## 1. Tech Stack

- **UI Framework:** React 18 (JavaScript ES6+, functional components & hooks)
- **Build Tool:** Vite
- **Routing:** React Router DOM v7 (lazy-loaded route code splitting)
- **Styling:** Tailwind CSS
- **Client State:** Redux Toolkit (`auth` session & `ui` sidebar/drawer state)
- **Server State:** TanStack React Query
- **HTTP Client:** Axios (`withCredentials: true` for `HttpOnly` cookie sessions)
- **Forms & Validation:** React Hook Form + Zod (`@hookform/resolvers`)
- **Charts & Icons:** Recharts, Lucide React
- **Notifications:** Sonner

---

## 2. Prerequisites

- **Node.js** v18+
- **PeopleHub Backend** running on `http://localhost:5000` with `CLIENT_URL=http://localhost:5173`

---

## 3. Installation & Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Ensure `.env` contains:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api/v1
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 4. Available Scripts

```bash
npm run dev       # Start Vite dev server on http://localhost:5173
npm run build     # Build optimized production bundle into dist/
npm run preview   # Preview the production build locally
```

---

## 5. Authentication & Security Architecture

- **Cookie-Based Auth:** JWTs are stored exclusively in backend `HttpOnly` cookies (`peoplehub_token`). No JWT tokens are ever stored in `localStorage` or `sessionStorage`.
- **Session Restoration:** On page load/refresh, `App.jsx` calls `GET /auth/me` to restore the active user and linked employee profile into Redux.
- **CSRF & Origin Compliance:** `VITE_API_BASE_URL` targets `http://localhost:5000/api/v1` while the app runs on `http://localhost:5173` so the browser `Origin` header matches the backend `CLIENT_URL` allowlist.
- **Strict Payload Hygiene:** Every form sends only the exact fields accepted by the backend `.strict()` Zod schemas.
- **Role-Based Access Control:** Both routes (`ProtectedRoute.jsx`) and navigation (`Sidebar.jsx`, `permissions.js`) adapt to `admin`, `hr`, `manager`, and `employee`, with backend authorization acting as the source of truth.

---

## 6. Modules & Backend Integration

- **Authentication:** Login, Forgot Password, Reset Password, Logout, Session Restoration (`/auth/*`)
- **Dashboards:** Role-specific dashboards for Admin, HR, Manager, and Employee (`/dashboard/*`)
- **Employees:** Search, filter, paginate, create, edit, view details, deactivate (`/employees/*`)
- **Departments:** List, search, create, edit, assign head, view department roster, deactivate (`/departments/*`)
- **Attendance:** Check-in, check-out, personal table & monthly calendar view, team/all attendance management, HR/Admin correction (`/attendance/*`)
- **Leaves:** Apply with live balance & date checks, view history, cancel, manager/HR/Admin approve & reject (`/leaves/*`)
- **Reports:** Attendance, Employee Distribution, and Leave aggregation reports with client-side CSV export generated from backend report JSON (`/reports/*`)
- **Notifications:** Unread counter badge, list, filter, mark read, mark all read (`/notifications/*`)
- **Settings:** Profile summary, Change Password (`/auth/change-password`), User Account Access Control (`/users/*` for Admin/HR), and Security Audit Logs (`/audit-logs` for Admin). Note: Organization-level profile configuration and notification preference toggles do not have dedicated backend endpoints and are intentionally omitted rather than mocked.
