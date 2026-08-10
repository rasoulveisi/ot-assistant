# Deployment Guide

This document outlines the environment secrets, configuration details, and step-by-step deployment instructions for the **OT Assistant** application.

---

## Architecture Overview

1. **Backend**: Cloudflare Worker (`api/`) connected to Cloudflare D1 Database.
2. **Frontend**: Angular SPA (`web/`) deployed to Netlify, configured with runtime environment variables.

---

## 1. Backend Deployment (Cloudflare Workers)

The backend is built with Hono and deployed as a Cloudflare Worker using Wrangler.

### Prerequisites

- Cloudflare Account
- Node.js (v20+)
- pnpm (v11+)

### Environment Variables & Secrets

The following environment variables and secrets must be configured:

#### Public Variables (in `wrangler.json`)
*   `APP_ENV`: Deployment environment (`development` / `production`).
*   `CORS_ORIGIN`: Allowed origins for CORS requests.
*   `AI_BASE_URL`: Base API URL for the AI provider (default: `https://openrouter.ai/api/v1`).
*   `AI_MODEL_PRIMARY`: Primary model name for plans generation (e.g., `openrouter/owl-alpha`).
*   `AI_MODEL_FALLBACK`: Fallback model name.

#### Secrets (Configure via Wrangler CLI)
*   `OPENROUTER_API_KEY`: API Key for OpenRouter.
*   `CLERK_SECRET_KEY`: Private key for authentication from Clerk Dashboard.
*   `CLERK_PUBLISHABLE_KEY`: Publishable key for Clerk integration.
*   `CLERK_ISSUER`: Clerk Issuer URL (e.g., `https://clerk.yourdomain.com` or development equivalent `https://your-instance.clerk.accounts.dev`).
*   `CLERK_JWKS_URL`: Clerk JWKS URI for token validation (e.g., `https://your-instance.clerk.accounts.dev/.well-known/jwks.json`).

### Step-by-Step Backend Deployment

1.  **Log in to Cloudflare:**
    ```bash
    cd api
    pnpm wrangler login
    ```

2.  **Create Production D1 Database:**
    ```bash
    pnpm wrangler d1 create ot_assistant_prod
    ```
    *Copy the output database ID and update your production environment binding configuration in `wrangler.json`.*

3.  **Run Database Migrations:**
    ```bash
    # Apply to local dev database
    pnpm wrangler d1 migrations apply ot_assistant_dev --local
    
    # Apply to production database
    pnpm wrangler d1 migrations apply ot_assistant_prod --remote
    ```

4.  **Set Secrets in Cloudflare:**
    ```bash
    pnpm wrangler secret put CLERK_ISSUER
    pnpm wrangler secret put CLERK_JWKS_URL
    pnpm wrangler secret put OPENROUTER_API_KEY
    pnpm wrangler secret put CLERK_SECRET_KEY
    pnpm wrangler secret put CLERK_PUBLISHABLE_KEY
    ```

5.  **Deploy the Worker:**
    ```bash
    pnpm wrangler deploy --env production
    ```

---

## 2. Frontend Deployment (Netlify)

The Angular frontend is built as a single-page app (SPA) and deployed to Netlify.

### Configuration Injection (Runtime Config)

We use a dynamic runtime config strategy to avoid rebuilding the Angular bundle for different environments:
*   A runtime config script writes to `public/config.js` at build time.
*   The script reads environment variables from the build/runtime environment.

### Environment Variables

Configure these variables in your Netlify Site settings under **Build & deploy > Environment**:

*   `NG_APP_ENV`: Build environment mode (e.g., `production`).
*   `NG_APP_API_BASE_URL`: The absolute URL to the Cloudflare Worker backend (e.g., `https://ot-assistant-api.yourname.workers.dev`).
*   `NG_APP_CLERK_PUBLISHABLE_KEY`: Clerk Publishable Key from Clerk Dashboard.

### Build and Directory Settings

*   **Build command**: `pnpm build` (Runs `prebuild` first to generate `public/config.js`).
*   **Publish directory**: `dist/web/browser`

### Redirects & Security Headers

Netlify routes are handled automatically via `/Users/rasoul/rasoul/ot-assistant/web/netlify.toml`:
*   All SPA routes (`/*`) are redirected to `/index.html`.
*   Standard security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Content-Security-Policy`) are applied.

---

## 3. Smoke Testing & Verification

Once deployed, you can verify backend and frontend endpoints.

### Backend Health Check
To verify backend health, run:
```bash
cd api
API_BASE_URL=https://your-deployed-api.workers.dev pnpm smoke
```
This runs the local verification script in `scripts/smoke.mjs` against the specified URL to verify status ok.
