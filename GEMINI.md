# Gemini Guidelines & Project Instructions: Bazardoot Ecommerce

This document contains essential instructions and rules for Gemini (and any AI assistants or developers) working on the **Bazardoot** codebase.

---

## 1. Project Overview & Tech Stack

- **Application Type**: Full-stack Ecommerce Application (Web-First, Cross-Platform)
- **Frontend**: React.js (JavaScript), Tailwind CSS, Zedux (`@zedux/react`), Lucide Icons (`lucide-react`), React-Toastify, Vite
  - **Web-First Responsiveness**: The application is a true web application on Desktop and Tablet (full-width layouts, desktop navigation, responsive grids). **NEVER wrap desktop views in an artificial phone frame or max-w-md mockup.**
  - **Native App Look on Mobile**: On mobile viewports (`< md`), the UI seamlessly transforms into a 100% full-screen native mobile application experience (app header, sticky bottom tab navigation, touch ergonomics, safe area support).
  - **No Zoom Allowed**: Mobile viewport strictly prevents pinch-to-zoom or double-tap zoom (`user-scalable=no`, `maximum-scale=1.0`, `touch-action: pan-x pan-y`).
  - **Dark + Light Theme Compatibility**: ALL UI components and views MUST support both Light and Dark themes seamlessly via Tailwind `dark:` classes, with a Floating Action Button (FAB) at the bottom right to toggle themes.
  - **CapacitorJS Compatibility**: All frontend features and architecture must be 100% CapacitorJS compatible to run as a cross-platform mobile app (iOS/Android) alongside web.
- **Backend**: Node.js, Express.js, MongoDB using Mongoose ODM.
- **Database**: Local MongoDB. Database name is strictly `bdnewdev` (`mongodb://127.0.0.1:27017/bdnewdev`).
- **Migrations**: `migrate-mongo` tool used for version-controlled database schema and seed migrations.
- **Containerization**: Dockerfile (multi-stage production build) and `docker-compose.yml`.

---

## 2. Responsive UI & Layout Rules

1. **Desktop & Tablet Viewports (`>= md`)**:
   - Use full-width responsive container layouts (`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`).
   - Render a full desktop navigation header across the top (logo, links, search input, cart, account actions).
   - Render desktop footers.
   - **Hide the mobile bottom tab bar** on tablet and desktop (`md:hidden`).
   - **Do NOT render a mobile frame mockup on desktop.**
2. **Mobile Viewport (`< md`)**:
   - Full viewport width and height (`w-full min-h-screen`).
   - Mobile app header with branding and search.
   - Fixed native bottom tab bar (`md:hidden fixed bottom-0 inset-x-0`).
   - Body content padded at bottom (`pb-24`) to prevent bottom nav overlap.
   - Touch targets must be minimum 44x44px.
3. **Strict Viewport / No-Zoom Policy**:
   - Mobile pinch-to-zoom and double-tap zoom MUST remain disabled at all times across all screens:
     ```html
     <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
     ```
4. **Dark + Light Theme Compatibility**:
   - Every single component, card, button, text, background, and modal MUST support both light and dark themes.
   - Use `dark:` Tailwind variant classes everywhere (e.g. `bg-white dark:bg-slate-900`, `text-slate-900 dark:text-white`, `border-slate-200 dark:border-slate-800`).
   - A floating theme switcher button (FAB) is present at the bottom right (`fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50`).
5. **Page Meta Tags & Dynamic Titles**:
   - Every new page/view MUST define and update:
     - Document `<title>` (e.g., `Bazardoot - <Page Name>`).
     - Standard header `<meta>` tags: `description`, `keywords`, Open Graph tags (`og:title`, `og:description`).
   - Use `setPageMeta({ title, description, keywords })` from `frontend/src/utils/seo.js`.
6. **Modals, Separate Pages & Confirmation Dialogs**:
   - **Separate Pages for Create / Edit / Details**: Multi-field forms, create/edit workflows, and item detail views MUST be implemented as **separate dedicated pages** (with Back button and breadcrumb/route support), NOT inside modal boxes.
   - **Modals**: Modals are reserved for lightweight confirmations or quick single-purpose prompts and MUST be rendered as an accessible, themed modal box component (supporting both light and dark themes).
   - **MANDATORY**: Any delete or destructive operation MUST be confirmed using a themed confirmation modal dialog first. Never execute a deletion silently or without explicit modal confirmation.
   - **MANDATORY Rejection Reason**: Any rejection/decline action anywhere in the system (e.g., product unapproval/rejection, order rejection or admin-side cancellation, return rejection, comment/reply moderation rejection, or any similar reject action) MUST require a non-empty rejection reason. The reason MUST be validated on both frontend and backend, stored/persisted where applicable, and MUST be sent to the other party (affected seller/customer/user) via notification/message so they know why it was rejected.
   - **STRICTLY PROHIBITED**: Native browser JavaScript dialogs (e.g. `window.alert()`, `window.confirm()`, or `window.prompt()`) must NEVER be used.
7. **User Feedback & Notifications (React-Toastify)**:
   - Any success, error, warning, or informational message MUST use `react-toastify`. Integrate and trigger toasts via `toast.success()`, `toast.error()`, `toast.warning()`, and `toast.info()`.
   - Toast notifications must be themed appropriately to match the active light/dark mode.
8. **Iconography (Lucide React)**:
   - All icons used anywhere in the application MUST be imported and rendered from `lucide-react`.
   - Do NOT use arbitrary SVGs, FontAwesome, or other icon libraries when a Lucide icon is available.
9. **Data Table Standards**:
   - **Even/Odd Striping**: Tables by default MUST feature alternating row colors (e.g., `even:bg-slate-50 dark:even:bg-slate-800/50`).
   - **Zero Horizontal Scrolling & Mobile Responsiveness (No Column Cut-Off)**: Data tables MUST NOT have horizontal scrollbars (`overflow-x-hidden`) and MUST NOT clip or cut off columns or headers (such as `"Actions"` or `"Scope"`) on narrow mobile viewports (`< md`). On `< md`, hide secondary columns (`hidden md:table-cell`) and display essential secondary metadata as compact sub-lines/badges inside the primary cell; keep the far-right Actions column compact (`w-12 md:w-20`) with a non-clipping header so every visible column fits cleanly within the mobile viewport.
   - **Row Actions Dropdown & Clipping Prevention**: Row actions MUST be positioned at the far right of the row using a triple-dot dropdown menu (`MoreVertical` or `MoreHorizontal` from `lucide-react`). Dropdown menus MUST NEVER get clipped by `overflow-x-hidden`, table headers, or card borders (even when the table has only 1–2 rows): either render the menu with `fixed` viewport coordinates (via `getBoundingClientRect()`) or ensure `overflow-visible` and smart direction (`index === 0 && length <= 2` opens downwards; bottom rows in taller tables open upwards) so every menu item (`View`, `Edit`, `Delete`) is always 100% visible and clickable.
   - **Clickable Table Rows (Read-Only View First)**: Clicking a row in a data table MUST open that item's dedicated **read-only Details / View page** first (with **Back**, **Edit**, and **Delete** buttons), NOT jump straight into Edit mode. Clicking **Edit** in the row's triple-dot menu (or on the Details page) opens Edit mode. The far-right action menu button uses `e.stopPropagation()` so row actions remain independent.
   - **Pagination**: Default to **15 items per page**, with responsive pagination controls placed at the bottom of the table.
   - **Full-Dataset Search & Filter Callback**: Search inputs and filter selectors above data tables MUST perform full-data server-side queries via API query parameters (`?search=...`), never purely in-memory current-page filtering. Typing in the search input must invoke the search callback and automatically reset pagination to page 1.
   - **Parent Container Height Spanning (No Artificial Table Height)**: Data tables and their enclosing cards MUST naturally span to fill the available height of their parent container (`flex-1 flex flex-col`) rather than having artificial hardcoded heights or arbitrary minimum heights (`min-h-[...]`). Table wrappers must NOT use `overflow-hidden` constraints that clip, trap, or prevent row action dropdown menus from floating freely (`z-50`).
10. **State Management (Zedux)**:
   - **MANDATORY**: ALL application-wide or cross-component state management MUST use **Zedux** (`@zedux/react`) atoms and ecosystems.
   - **STRICTLY PROHIBITED**: React Context API (`createContext`, `useContext`) is strictly forbidden for shared/global state and MUST NOT be used. Store all modular state in Zedux atoms (`frontend/src/atoms/`).

---

## 3. Role Hierarchy & Multi-Tier Architecture

The application uses a flexible, multi-tier organizational role system:

1. **Hierarchy Tree**:
   - **Super Admin** (`super_admin`, Level 100): Complete system oversight, global governance.
   - **Admin** (`admin`, Level 90): Platform management, department supervision.
   - **SPM** (`spm`, Level 80): State Project Manager (manages entire state operations, DPMs, state revenue).
   - **DPM** (`dpm`, Level 70): District Project Manager (manages entire district operations, franchise onboarding).
   - **Franchise** (`franchise`, Level 60): Local zone franchise, local deliveries, merchant coordination.
   - **Seller** (`seller`, Level 50): Stores, products, local inventory, fulfillment.
2. **Departmental Roles (Parallel Functional Groups)**:
   - **Sales**: `sales_manager` (Level 65), `sales_executive` (Level 45).
   - **Billing & Finance**: `billing_manager` (Level 65), `billing_executive` (Level 45).
   - **Customer Support**: `customer_support_manager` (Level 65), `customer_support_agent` (Level 45).
   - **Logistics**: `warehouse_manager` (Level 60), `delivery_partner` (Level 30).
   - **Customers**: `customer` (Level 10).
3. **Multiple Roles Support**:
   - Users can hold multiple roles simultaneously (`roles: [String]`, `assignedRoles: [Object]` with department and state/district jurisdiction).
4. **Strict RBAC & API Parity Enforcement**:
   - Role-Based Access Control (RBAC) MUST be enforced across both Frontend and Backend layers.
   - **Zero Trust UI**: Anything hidden, disabled, or restricted on the UI MUST also be strictly validated, authorized, and prohibited on the API side. UI security is only for user experience; backend API endpoints must independently enforce role authorization using middleware (`protect`, `restrictTo`). Never rely solely on client-side role checks.
5. **Mandatory Customer Role**:
   - Every single user account in the system MUST have the `customer` role assigned (`roles.includes('customer')`). Higher-tier roles (`super_admin`, `seller`, `admin`, `spm`, etc.) are held in addition to the base `customer` role.
6. **Customer Portal Boundary & Dashboard Redirect**:
   - The operations dashboard (`/dashboard`) is strictly protected and exclusively for management and operations tiers.
   - If a user is currently operating in the `customer` role, any attempt to access `/dashboard` MUST immediately redirect them back to the retail storefront (`/`).
   - In the dashboard view, retail-specific header elements like the Cart button are removed, and the **Role Switcher** dropdown is placed in the top header instead.
   - Switching to `customer` portal routes immediately to `/`, and switching to a management portal routes to `/dashboard`.
   - Backend APIs strictly enforce this parity via `X-Active-Role` validation: requests under the `customer` role are forbidden on administrative endpoints.

---

## 4. Authentication & Security Architecture

1. **Authentication Methods**:
   - **Password Login**: Email or Mobile + salt-hashed password (bcryptjs with 10 salt rounds).
   - **OTP Login**:
     - Mobile OTP: MSG91 provider via `backend/utils/smsService.js`.
     - Email OTP: Nodemailer SMTP via `backend/utils/emailService.js` and stored templates in `backend/templates/email/`.
   - **Google Sign-In**: Firebase Admin SDK (`backend/config/firebase.js`) verifies client ID tokens.
2. **Token Lifecycle & Storage**:
   - **Access Token**: Short-lived (24 hours).
   - **Refresh Token**: Long-lived (6 months / 180 days).
   - Stored securely in `HttpOnly`, `SameSite: 'lax'` cookies (`bd_access_token`, `bd_refresh_token`).
   - Also returned in JSON response to support Capacitor mobile apps.
   - **Token Rotation**: Using a refresh token generates a new pair and revokes the old refresh token. Replay of a revoked token invalidates all user sessions.

---

## 5. Strict Backend Directory Conventions

Whenever adding backend functionality, you **MUST** follow these exact folder names:

| Purpose | Directory Path | User Rule & Constraint |
| :--- | :--- | :--- |
| **Routes** | `/backend/route/` | Every route file MUST be inside `/route` folder (singular). |
| **Controllers** | `/backend/controller/` | Every controller file MUST be inside `/controller` folder (singular). |
| **Models** | `/backend/models/` | Every Mongoose model MUST be inside `/models` folder (plural). |
| **Templates** | `/backend/templates/email/` | Email templates stored here. |
| **Utils** | `/backend/utils/` | Reusable services (email, SMS, tokens). |
| **Config** | `/backend/config/` | Database and third-party configs (Firebase, Mongo). |

---

## 6. Database Migrations & Seeded Users

> [!IMPORTANT]
> **STRICT DATABASE RULE**: Any and all database changes (schema updates, new collections, index creation, data transformations, seed records) MUST be carried out strictly through version-controlled database migrations using `migrate-mongo`. Direct manual database edits or un-migrated schema mutations are strictly prohibited.

From the project root:

- **`npm run migrate:up`**: Runs pending migrations.
- **`npm run migrate:down`**: Reverts the last migration.
- **`npm run migrate:status`**: Displays status of all migrations.
- **Creating new migration**: Run `npx migrate-mongo create <migration-name>` inside the `backend` folder.

### Initial Seeded Super Admin
- **Email**: `sanjeet@admin.com`
- **Mobile**: `7903003794`
- **Password**: `12345` (stored salt-hashed with bcryptjs)
- **Role**: `super_admin`

---

## 7. Available Scripts

From the project root:

- **`npm run dev`**: Runs **both Frontend and Backend concurrently** for local development.
  - Frontend: `http://localhost:3000`
  - Backend API: `http://localhost:5000`
- **`npm run dev:backend`**: Runs backend only using `nodemon`.
- **`npm run dev:frontend`**: Runs frontend only using Vite dev server.
- **`npm run migrate:up`**: Runs database migrations.
- **`npm run build`**: Builds production frontend bundle into `/frontend/dist`.
- **`npm start`**: Starts production Express server.
- **`npm run install:all`**: Installs root, backend, and frontend dependencies.

---

## 8. Cluster Mode Architecture & Multi-Process Rules

The Node.js backend runs in **Cluster Mode by default** (`backend/server.js` uses `node:cluster` to fork one worker per available CPU core, configurable via `CLUSTER_WORKERS` and `CLUSTER_ENABLED`). Every future backend feature MUST be designed to be 100% cluster-safe across multiple worker processes:

1. **Stateless Workers (No Shared Mutable In-Memory State)**:
   - NEVER store user sessions, OTPs, rate-limit counters, carts, locks, job queues, or mutable application state in process memory (`Map`, `Set`, module-level variables).
   - Persist all shared or mutable state in MongoDB (or an external shared store). Read-only / immutable static caches (such as static geo lookups) are acceptable only if worker-local divergence is harmless.
2. **Collision-Free File Uploads & Disk Writes**:
   - All uploaded or generated filenames written to `backend/uploads/` MUST include a high-entropy random suffix alongside `Date.now()` (or a UUID/ObjectId) so concurrent workers never overwrite each other's files.
3. **Database Connection Pooling**:
   - Each worker maintains its own Mongoose connection pool (`MONGO_MAX_POOL_SIZE`, defaulting to `10` per worker in `backend/config/db.js`). Avoid setting high per-worker pool sizes that could exhaust MongoDB connections when multiplied by CPU count.
4. **Background Jobs, Timers & Scheduled Tasks**:
   - Do NOT register uncoordinated `setInterval` / cron jobs inside worker startup paths, as they would execute N times simultaneously (once per worker). Either run scheduled work on `cluster.isPrimary`, use distributed MongoDB locks/idempotent queries, or run a dedicated worker.
5. **Real-Time / WebSockets (If Added Later)**:
   - Never rely on single-process in-memory socket rooms; use a shared pub/sub adapter (e.g., Redis adapter) if WebSockets or SSE fan-out are introduced.
6. **Graceful Shutdown**:
   - Workers must cleanly close HTTP servers and MongoDB connections on `SIGTERM`, `SIGINT`, and primary IPC `'shutdown'` messages.
