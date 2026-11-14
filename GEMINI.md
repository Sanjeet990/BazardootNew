# Gemini Guidelines & Project Instructions: Bazardoot Ecommerce

This document contains essential instructions and rules for Gemini (and any AI assistants or developers) working on the **Bazardoot** codebase.

---

## 1. Project Overview & Tech Stack

- **Application Type**: Full-stack Ecommerce Application (Web-First, Cross-Platform)
- **Frontend**: React.js (JavaScript), Tailwind CSS, Lucide Icons, Vite
  - **Web-First Responsiveness**: The application is a true web application on Desktop and Tablet (full-width layouts, desktop navigation, responsive grids). **NEVER wrap desktop views in an artificial phone frame or max-w-md mockup.**
  - **Native App Look on Mobile**: On mobile viewports (`< md`), the UI seamlessly transforms into a 100% full-screen native mobile application experience (app header, sticky bottom tab navigation, touch ergonomics, safe area support).
  - **No Zoom Allowed**: Mobile viewport strictly prevents pinch-to-zoom or double-tap zoom (`user-scalable=no`, `maximum-scale=1.0`, `touch-action: pan-x pan-y`).
  - **Dark + Light Theme Compatibility**: ALL UI components and views MUST support both Light and Dark themes seamlessly via Tailwind `dark:` classes, with a Floating Action Button (FAB) at the bottom right to toggle themes.
  - **CapacitorJS Compatibility**: All frontend features and architecture must be 100% CapacitorJS compatible to run as a cross-platform mobile app (iOS/Android) alongside web.
- **Backend**: Node.js, Express.js, MongoDB using Mongoose ODM.
- **Database**: Local MongoDB. Database name is strictly `bdnewdev` (`mongodb://127.0.0.1:27017/bdnewdev`).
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

---

## 3. CapacitorJS Compatibility Guidelines

Every feature developed on the frontend must be engineered with **CapacitorJS** hybrid mobile app compatibility in mind:

1. **Relative & Configurable API Calls**:
   - Never hardcode `http://localhost:5000` inside frontend components.
   - Use relative paths (`/api/...`) for web proxying, backed by environment variables (`VITE_API_BASE_URL`) so Capacitor native builds can direct requests to a live or configured backend host.
2. **Capacitor-Friendly Storage & Auth**:
   - Store session and auth tokens using web-compatible mechanisms (`localStorage` / standard cookies with Bearer token headers) that easily bridge to `@capacitor/preferences`.
3. **Safe Area & Hardware Integration**:
   - Respect mobile safe areas (`safe-top`, `safe-bottom`, `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) for notches, status bars, and home indicators.
   - Ensure back button handling, touch gestures, and modals do not break native mobile app navigation.
4. **Fallback Handling**:
   - When integrating native device features (e.g., camera, file upload, geolocation, notifications), write modular wrappers that gracefully support both standard Web APIs and Capacitor native plugins.

---

## 4. Strict Backend Directory Conventions

Whenever adding backend functionality, you **MUST** follow these exact folder names:

| Purpose | Directory Path | User Rule & Constraint |
| :--- | :--- | :--- |
| **Routes** | `/backend/route/` | Every route file MUST be inside `/route` folder (singular). |
| **Controllers** | `/backend/controller/` | Every controller file MUST be inside `/controller` folder (singular). |
| **Models** | `/backend/models/` | Every Mongoose model MUST be inside `/models` folder (plural). |
| **Config** | `/backend/config/` | Database and configuration setup. |

### Adding a New Backend Feature Example
When creating a feature (e.g., `Product`):
1. **Model**: Create schema in `/backend/models/Product.js`
2. **Controller**: Create controller functions in `/backend/controller/productController.js`
3. **Route**: Create Express router in `/backend/route/productRoute.js`
4. **Register**: Mount the router in `/backend/server.js` under `/api/products`

---

## 5. Environment Variables & Database Connection

- Development MongoDB Connection String:
  ```env
  PORT=5000
  MONGODB_URI=mongodb://127.0.0.1:27017/bdnewdev
  NODE_ENV=development
  ```
- File locations:
  - Backend environment: `/backend/.env`
  - Template: `/backend/.env.example`

---

## 6. Available Scripts

From the project root:

- **`npm run dev`**: Runs **both Frontend and Backend concurrently** for local development.
  - Frontend: `http://localhost:3000`
  - Backend API: `http://localhost:5000`
- **`npm run dev:backend`**: Runs backend only using `nodemon`.
- **`npm run dev:frontend`**: Runs frontend only using Vite dev server.
- **`npm run build`**: Builds production frontend bundle into `/frontend/dist`.
- **`npm start`**: Starts production Express server (serves API and built frontend static assets).
- **`npm run install:all`**: Installs root, backend, and frontend dependencies.

---

## 7. Docker Deployment

- **Single Container Multi-Stage Build**:
  ```bash
  docker build -t bazardoot .
  docker run -p 5000:5000 -e MONGODB_URI=mongodb://host.docker.internal:27017/bdnewdev bazardoot
  ```
- **Full Stack with Docker Compose** (includes MongoDB `bdnewdev`):
  ```bash
  docker compose up --build
  ```

---

## 8. Development Guidelines for Gemini

1. **Incremental Feature Addition**: Do not introduce unrequested features or mock databases. Wait for user prompts to add models, endpoints, or UI screens.
2. **Strict Folder Enforcement**: Never create routes outside `/backend/route`, controllers outside `/backend/controller`, or models outside `/backend/models`.
3. **Database Consistency**: Always connect to database `bdnewdev`.
4. **True Web Responsiveness**: Desktop and Tablet must be full-width, clean responsive web layouts. Mobile must be a full-bleed native app experience. Never use centered phone frame mockups on desktop.
5. **Dark + Light Support**: Every component and page must support both dark and light modes.
6. **No Zoom**: Always keep zooming disabled on mobile web (`user-scalable=no`).
7. **Title & Meta Tags**: Any new page must dynamically set page title and header meta tags.
8. **CapacitorJS Compatibility**: Design all frontend logic to be drop-in compatible with CapacitorJS mobile builds.
