# OT Assistant (Occupational Therapy Assistant)

OT Assistant is a lightweight standalone application designed to assist Occupational Therapists (OTs) and their clients. It provides a structured flow where clients complete an intake questionnaire, and therapists can generate personalized daily/weekly activity plans powered by AI. It also supports progress tracking, simple client-therapist messaging, and role administration.

---

## 🚀 Quick Start for Developers

Follow these steps to run the complete stack locally.

### Prerequisites
- **Node.js**: v20 or newer
- **pnpm**: v9 or newer (install with `npm install -g pnpm` if needed)
- **Wrangler CLI**: For Cloudflare Workers and D1 database (installed locally as a dev dependency)

---

## 1. Directory Structure
- [`/api`](file:///Users/rasoul/rasoul/apps/ot-assistant/api): Cloudflare Workers backend API using the Hono framework. Persistent data is stored in D1.
- [`/web`](file:///Users/rasoul/rasoul/apps/ot-assistant/web): Angular frontend Single Page Application (SPA) styled with PrimeNG.
- [`/backoffice`](file:///Users/rasoul/rasoul/apps/ot-assistant/backoffice): Minimal admin control panel using Alpine.js and Tailwind CSS.
- [`/docs`](file:///Users/rasoul/rasoul/apps/ot-assistant/docs): Product requirements, design specs, verification details, and deployment guides.

---

## 2. Running Locally

### Step 1: Start the Backend (API)
The backend requires a local SQLite D1 database.
```bash
cd api
pnpm install

# Run database schema migrations
pnpm db:migrate:local

# Start backend worker (runs on http://localhost:8787)
pnpm dev
```
*Note: Clerk keys, OpenRouter keys, and other secrets are loaded from the backend `.dev.vars` file.*

### Step 2: Start the Frontend (Web)
```bash
cd ../web
pnpm install

# Generate the runtime configuration script
pnpm sync:config

# Start Angular development server (runs on http://localhost:4200)
pnpm start
```

### Step 3: Access the Backoffice Admin
Open [`backoffice/index.html`](file:///Users/rasoul/rasoul/apps/ot-assistant/backoffice/index.html) directly in your browser. Use the admin secret configured as `BACKOFFICE_SECRET` in `api/.dev.vars` (e.g. `supersecret123`) to authenticate, refresh users, and assign roles.

---

## 3. Database Schema

The SQLite D1 database contains the following tables:
- **`users`**: Clerk authentication records, emails, names, and roles (`therapist`, `client`, `admin`).
- **`clients`**: Linking table associating clients with their assigned therapists.
- **`intakes`**: Client goals, daily challenges, equipment, and duration preferences.
- **`plans`**: AI-generated activity plan metadata.
- **`plan_activities`**: Individual activities linked to a plan (instructions, frequency, duration).
- **`activity_completions`**: Record of completed activities, with client notes, mood, and effort tracking.
- **`messages`**: Log of messages sent between therapists and clients.
- **`ai_generation_logs`**: Redacted request/response history from OpenRouter AI calls.

---

## 4. Verification and Testing

### Backend Typecheck & Build
```bash
cd api
pnpm build
```

### Frontend Tests & Build
```bash
cd web
# Run Unit Tests via Vitest
pnpm test --watch=false

# Run Production Build
pnpm build
```

---

## 🤖 AI / LLM Integration
If you are an AI coding assistant (like Antigravity, Cursor, Windsurf, or Claude), please refer to the specialized developer guide in [**`agent.md`**](file:///Users/rasoul/rasoul/apps/ot-assistant/agent.md) for strict rules, code conventions, and safety requirements.
