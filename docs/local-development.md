# OT Assistant Local Development Guide

This document outlines how to set up, run, test, and manage the OT Assistant application locally.

## Prerequisites

- **Node.js**: v18 or newer
- **pnpm**: v9 or newer (installed globally via `npm install -g pnpm`)
- **Cloudflare Wrangler**: (Installed locally as a development dependency)

---

## 1. Directory Structure

- `/api`: The backend Cloudflare Workers API (using Hono & D1)
- `/web`: The frontend Angular Single Page Application
- `/backoffice`: The admin dashboard for managing users and roles
- `/docs`: Documentation and specifications

---

## 2. Backend Setup (`/api`)

The backend is built as a Cloudflare Worker using Hono, persisting data in a Cloudflare D1 database.

### Setup and Install Dependencies
```bash
cd api
pnpm install
```

### Apply D1 Local Migrations
The local D1 database schema is set up using wrangler migrations:
```bash
pnpm db:migrate:local
# Under the hood, this runs:
# wrangler d1 migrations apply ot_assistant_dev --local
```

### Local Environment Variables
A `.dev.vars` file contains development keys. For local dev, a pre-configured `.dev.vars` is loaded:
- `CLERK_PUBLISHABLE_KEY`: Public Clerk auth key.
- `CLERK_SECRET_KEY`: Secret Clerk key for backend authorization validation.
- `OPENROUTER_API_KEY`: API Key for AI plan generation.
- `BACKOFFICE_SECRET`: Token protecting backoffice admin operations.

### Run Backend Server
To start the Hono api locally at `http://localhost:8787`:
```bash
pnpm dev
```

### Build & Typecheck
Ensure TypeScript compiles properly:
```bash
pnpm build
```

---

## 3. Frontend Setup (`/web`)

The frontend is an Angular Single Page Application utilizing PrimeNG component library.

### Setup and Install Dependencies
```bash
cd web
pnpm install
```

### Runtime Configuration
Before running or building, the configuration script generates the browser runtime config from the environment variables (or falls back to localhost defaults):
```bash
pnpm sync:config
```

### Run Frontend Server
To start the Angular application locally at `http://localhost:4200`:
```bash
pnpm start
```

### Run Unit Tests
To run the front-end vitest test suite once:
```bash
pnpm test --watch=false
```

### Build
Generate the production build:
```bash
pnpm build
```

---

## 4. Backoffice Setup (`/backoffice`)

The backoffice dashboard is a lightweight static single-page utility (`index.html`) using AlpineJS and TailwindCSS.

To run it:
1. Open the file `backoffice/index.html` in your browser.
2. Enter the `Admin Secret` (configured as `BACKOFFICE_SECRET` in `api/.dev.vars`, e.g., `supersecret123`).
3. Press **Refresh Users** to query and manage users and assign roles (`client`, `therapist`, `admin`).
