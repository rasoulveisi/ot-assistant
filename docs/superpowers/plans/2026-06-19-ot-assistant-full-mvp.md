# OT Assistant Full MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first deployable OT Assistant MVP with therapist/client workflows, a small private backoffice, Cloudflare Worker API, D1 persistence, Clerk auth wiring, backend-only AI generation, and raw AI generation logs.

**Architecture:** The app is split into an Angular SPA in `web/`, a Cloudflare Worker API in `api/`, and a very small static backoffice in `backoffice/`. The frontend and backoffice call only the Worker API; the Worker owns D1 access, role checks, Clerk token checks, invitation workflow endpoints, and OpenRouter calls.

**Tech Stack:** Angular 21, Tailwind CSS, PrimeNG, Cloudflare Workers, Hono, D1, Vitest, Clerk, OpenRouter, pnpm, Netlify/static hosting.

---

## Current State

- `/Users/rasoul/rasoul/ot-assistant/web` already exists from `ng new`.
- Tailwind/PrimeNG package entries and project `.npmrc` are already present in `web/`.
- Dependency install is blocked in the current Codex sandbox by DNS failures to `registry.npmjs.org`.
- `/Users/rasoul/rasoul/ot-assistant/api` exists and is empty.
- `/Users/rasoul/rasoul/ot-assistant/docs/2026-06-18-ot-assistant-mvp-design.md` is the approved design source.
- `/Users/rasoul/rasoul/ot-assistant/backoffice` does not exist yet.

## File Structure

Final target structure:

```text
/Users/rasoul/rasoul/ot-assistant/
  .npmrc
  api/
    package.json
    tsconfig.json
    wrangler.toml
    vitest.config.ts
    .env.example
    src/
      index.ts
      app.ts
      env.ts
      db/
        schema.ts
        migrations/
          0001_initial.sql
        repositories.ts
      middleware/
        auth.ts
        cors.ts
      modules/
        ai/
          provider.ts
          plan-generator.ts
          prompt.ts
        clients/
          client.service.ts
          client.routes.ts
        dashboard/
          dashboard.routes.ts
        intakes/
          intake.service.ts
          intake.routes.ts
        invitations/
          invitation.service.ts
          invitation.routes.ts
        messages/
          message.service.ts
          message.routes.ts
        plans/
          plan.service.ts
          plan.routes.ts
        progress/
          progress.service.ts
          progress.routes.ts
        users/
          user.service.ts
          user.routes.ts
        backoffice/
          backoffice.routes.ts
    tests/
      health.test.ts
      auth.test.ts
      clients.test.ts
      plans.test.ts
      progress-messages.test.ts
      backoffice.test.ts
  backoffice/
    index.html
    app.js
    styles.css
  docs/
    2026-06-18-ot-assistant-mvp-design.md
    deployment.md
    local-development.md
    superpowers/plans/
      2026-06-19-angular-web-scaffold.md
      2026-06-19-ot-assistant-full-mvp.md
  web/
    .npmrc
    .postcssrc.json
    package.json
    angular.json
    src/
      app/
        app.config.ts
        app.routes.ts
        core/
          api/
            api-client.ts
            api-client.spec.ts
            models.ts
          auth/
            auth.service.ts
            auth.guard.ts
            role.guard.ts
          config/
            app-config.ts
        layout/
          app-shell.component.ts
          app-shell.component.html
          app-shell.component.css
        shared/
          ui/
            empty-state.component.ts
            metric-tile.component.ts
            page-header.component.ts
        features/
          client/
            client-home.page.ts
            client-intake.page.ts
            client-plan.page.ts
            client-progress.page.ts
            client-messages.page.ts
          therapist/
            therapist-dashboard.page.ts
            therapist-clients.page.ts
            therapist-client-detail.page.ts
            therapist-plan-editor.page.ts
            therapist-messages.page.ts
          account/
            account.page.ts
      styles.css
```

## Implementation Rules

- Keep AI provider secrets only in the Worker.
- Keep frontend config public: API base URL and Clerk publishable key only.
- Store raw AI request/response payloads in `ai_generation_logs` for MVP debugging, excluding auth headers, Clerk tokens, and provider keys.
- Use lightweight checks only: required fields and ownership checks.
- Keep backoffice private-domain oriented and simple: no separate login in MVP.
- Use `.npmrc` with `registry=https://registry.npmjs.org/` at app root and `web/`.
- Use commits only when the workspace is inside a git repo. If not, print `No git repo; commit skipped`.

### Task 1: Dependency Install And Workspace Baseline

Agent: gpt-5.3-codex-spark / reasoning_effort=low

**Files:**
- Modify: `/Users/rasoul/rasoul/ot-assistant/.npmrc`
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/.npmrc`
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/package.json`
- Create: `/Users/rasoul/rasoul/ot-assistant/docs/local-development.md`

- [ ] **Step 1: Verify npm registry config**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
npm config get registry
pnpm config get registry
cd web
npm config get registry
pnpm config get registry
```

Expected output: every command prints `https://registry.npmjs.org/`.

- [ ] **Step 2: Confirm web dependencies include UI stack**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
node -e "const pkg=require('./package.json'); console.log(pkg.dependencies.primeng); console.log(pkg.dependencies['@primeuix/themes']); console.log(pkg.devDependencies.tailwindcss); console.log(pkg.devDependencies['@tailwindcss/postcss']);"
```

Expected output:

```text
^21.1.8
^2.0.3
^4.3.1
^4.3.1
```

- [ ] **Step 3: Install web dependencies**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm install
```

Expected: exits with code 0 and creates `node_modules` plus `pnpm-lock.yaml`.

- [ ] **Step 4: Write local development doc**

Create `/Users/rasoul/rasoul/ot-assistant/docs/local-development.md`:

```markdown
# Local Development

## Frontend

```sh
cd web
pnpm install
pnpm start
```

The frontend runs on `http://localhost:4200`.

## API

```sh
cd api
pnpm install
pnpm db:migrate:local
pnpm dev
```

The API runs on `http://localhost:8787`.

## Backoffice

```sh
cd backoffice
python3 -m http.server 4300
```

The backoffice runs on `http://localhost:4300`.
```

- [ ] **Step 5: Verify frontend build baseline**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add .npmrc web/.npmrc web/package.json web/pnpm-lock.yaml docs/local-development.md
  git commit -m "chore: install frontend ui dependencies"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 2: Cloudflare Worker API Scaffold

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/package.json`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tsconfig.json`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/vitest.config.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/wrangler.toml`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/.env.example`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/index.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/env.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/middleware/cors.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/health.test.ts`

- [ ] **Step 1: Create API package files**

Create `/Users/rasoul/rasoul/ot-assistant/api/package.json`:

```json
{
  "name": "ot-assistant-api",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@11.5.1",
  "scripts": {
    "dev": "wrangler dev --config ./wrangler.toml --env dev --port 8787",
    "build": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "db:migrate:local": "wrangler d1 migrations apply ot_assistant_local --local",
    "db:migrate:dev": "wrangler d1 migrations apply ot_assistant_dev --env dev --remote",
    "deploy:dev": "wrangler deploy --config ./wrangler.toml --env dev",
    "deploy:prod": "wrangler deploy --config ./wrangler.toml --env production"
  },
  "dependencies": {
    "@hono/zod-openapi": "^1.4.0",
    "hono": "^4.12.0",
    "jose": "^6.1.0",
    "zod": "^4.1.0"
  },
  "devDependencies": {
    "@cloudflare/vitest-pool-workers": "^0.16.0",
    "@cloudflare/workers-types": "^4.20260601.0",
    "@types/node": "^25.0.0",
    "typescript": "^6.0.0",
    "vitest": "^4.1.0",
    "wrangler": "^4.95.0"
  }
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true,
    "types": ["@cloudflare/workers-types", "vitest"],
    "noEmit": true
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 2: Create Worker config**

Create `/Users/rasoul/rasoul/ot-assistant/api/wrangler.toml`:

```toml
name = "ot-assistant-api"
main = "src/index.ts"
compatibility_date = "2026-06-18"
compatibility_flags = ["nodejs_compat"]
workers_dev = true

[vars]
APP_ENV = "local"
CORS_ORIGIN = "http://localhost:4200,http://localhost:4300"
AI_BASE_URL = "https://openrouter.ai/api/v1"
AI_MODEL_PRIMARY = "openrouter/owl-alpha"
AI_MODEL_FALLBACKS = "nvidia/nemotron-3-ultra-550b-a55b:free,openai/gpt-oss-120b:free"
AI_TIMEOUT_MS = "30000"
AI_MAX_RETRIES = "1"

[[d1_databases]]
binding = "DB"
database_name = "ot_assistant_local"
database_id = "local-ot-assistant-development-id"
migrations_dir = "src/db/migrations"

[env.dev]
name = "ot-assistant-api-dev"
workers_dev = true
routes = [
  { pattern = "api-dev-otassistant.otconnect.ir", custom_domain = true }
]

[env.dev.vars]
APP_ENV = "dev"
CORS_ORIGIN = "https://dev-otassistant.otconnect.ir,https://bo-dev-otassistant.otconnect.ir"
AI_BASE_URL = "https://openrouter.ai/api/v1"
AI_MODEL_PRIMARY = "openrouter/owl-alpha"
AI_MODEL_FALLBACKS = "nvidia/nemotron-3-ultra-550b-a55b:free,openai/gpt-oss-120b:free"
AI_TIMEOUT_MS = "30000"
AI_MAX_RETRIES = "1"

[[env.dev.d1_databases]]
binding = "DB"
database_name = "ot_assistant_dev"
database_id = "00000000-0000-0000-0000-000000000001"
migrations_dir = "src/db/migrations"

[env.production]
name = "ot-assistant-api"
workers_dev = true
routes = [
  { pattern = "api-otassistant.otconnect.ir", custom_domain = true }
]

[env.production.vars]
APP_ENV = "production"
CORS_ORIGIN = "https://otassistant.otconnect.ir,https://bo-otassistant.otconnect.ir"
AI_BASE_URL = "https://openrouter.ai/api/v1"
AI_MODEL_PRIMARY = "openrouter/owl-alpha"
AI_MODEL_FALLBACKS = "nvidia/nemotron-3-ultra-550b-a55b:free,openai/gpt-oss-120b:free"
AI_TIMEOUT_MS = "30000"
AI_MAX_RETRIES = "1"

[[env.production.d1_databases]]
binding = "DB"
database_name = "ot_assistant_prod"
database_id = "00000000-0000-0000-0000-000000000002"
migrations_dir = "src/db/migrations"
```

Create `/Users/rasoul/rasoul/ot-assistant/api/.env.example`:

```bash
APP_ENV=local
CLERK_ISSUER=https://example.clerk.accounts.dev
CLERK_JWKS_URL=https://example.clerk.accounts.dev/.well-known/jwks.json
OPENROUTER_API_KEY=local-development-key
```

- [ ] **Step 3: Write failing health test**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/health.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import app from '../src/app';

const env = {
  APP_ENV: 'local',
  CORS_ORIGIN: 'http://localhost:4200,http://localhost:4300',
  AI_BASE_URL: 'https://openrouter.ai/api/v1',
  AI_MODEL_PRIMARY: 'openrouter/owl-alpha',
  AI_MODEL_FALLBACKS: 'nvidia/nemotron-3-ultra-550b-a55b:free,openai/gpt-oss-120b:free',
  AI_TIMEOUT_MS: '30000',
  AI_MAX_RETRIES: '1',
};

describe('health routes', () => {
  it('returns public health', async () => {
    const response = await app.request('/health', {}, env);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, service: 'ot-assistant-api' });
  });

  it('returns API health with CORS', async () => {
    const response = await app.request('/api/v1/health', {
      headers: { Origin: 'http://localhost:4200' },
    }, env);
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:4200');
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/health.test.ts
```

Expected: fails because `src/app.ts` does not exist.

- [ ] **Step 4: Implement health app**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/env.ts`:

```ts
export interface Env {
  DB?: D1Database;
  APP_ENV: 'local' | 'dev' | 'production';
  CORS_ORIGIN: string;
  CLERK_ISSUER?: string;
  CLERK_JWKS_URL?: string;
  OPENROUTER_API_KEY?: string;
  AI_BASE_URL: string;
  AI_MODEL_PRIMARY: string;
  AI_MODEL_FALLBACKS: string;
  AI_TIMEOUT_MS: string;
  AI_MAX_RETRIES: string;
}

export function getAllowedOrigins(env: Pick<Env, 'CORS_ORIGIN'>): string[] {
  return env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/middleware/cors.ts`:

```ts
import type { Context, Next } from 'hono';
import type { Env, getAllowedOrigins } from '../env';
import { getAllowedOrigins as originsFromEnv } from '../env';

export function applyCors(c: Context<{ Bindings: Env }>): void {
  const origin = c.req.header('Origin');
  const allowed = originsFromEnv(c.env);
  if (origin && allowed.includes(origin)) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Vary', 'Origin');
  }
  c.header('Access-Control-Allow-Headers', 'authorization,content-type');
  c.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,OPTIONS');
}

export async function corsMiddleware(c: Context<{ Bindings: Env }>, next: Next): Promise<Response | void> {
  applyCors(c);
  if (c.req.method === 'OPTIONS') {
    return c.body(null, 204);
  }
  await next();
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from './env';
import { corsMiddleware } from './middleware/cors';

const app = new Hono<{ Bindings: Env }>();

app.use('*', corsMiddleware);

app.get('/health', (c) => c.json({ ok: true, service: 'ot-assistant-api' }));
app.get('/api/v1/health', (c) => c.json({ ok: true, service: 'ot-assistant-api' }));

export default app;
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/index.ts`:

```ts
import app from './app';

export default app;
```

- [ ] **Step 5: Verify health**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm install
pnpm test tests/health.test.ts
pnpm build
```

Expected: install, test, and typecheck exit with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api
  git commit -m "feat(api): scaffold worker health endpoint"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 3: D1 Schema And Repository Layer

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/db/migrations/0001_initial.sql`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/db/schema.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/db/repositories.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/db-repositories.test.ts`

- [ ] **Step 1: Write repository test**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/db-repositories.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createId, normalizeRole } from '../src/db/repositories';

describe('repository helpers', () => {
  it('creates prefixed ids', () => {
    expect(createId('usr')).toMatch(/^usr_[a-z0-9]{16}$/);
  });

  it('normalizes allowed roles', () => {
    expect(normalizeRole('therapist')).toBe('therapist');
    expect(normalizeRole('client')).toBe('client');
    expect(normalizeRole('admin')).toBe('admin');
    expect(normalizeRole('bad')).toBe('client');
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/db-repositories.test.ts
```

Expected: fails because `src/db/repositories.ts` does not exist.

- [ ] **Step 2: Create migration**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/db/migrations/0001_initial.sql`:

```sql
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('therapist', 'client', 'admin')),
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  therapist_user_id TEXT,
  client_user_id TEXT,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT NOT NULL DEFAULT '',
  invitation_email TEXT NOT NULL DEFAULT '',
  invitation_status TEXT NOT NULL DEFAULT 'not_sent',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (therapist_user_id) REFERENCES users(id),
  FOREIGN KEY (client_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS intakes (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL UNIQUE,
  goals_json TEXT NOT NULL DEFAULT '[]',
  daily_challenges TEXT NOT NULL DEFAULT '',
  age_range TEXT NOT NULL DEFAULT '',
  available_equipment TEXT NOT NULL DEFAULT '',
  session_length_minutes INTEGER NOT NULL DEFAULT 10,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('ai', 'therapist')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS plan_activities (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 10,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (plan_id) REFERENCES plans(id)
);

CREATE TABLE IF NOT EXISTS activity_completions (
  id TEXT PRIMARY KEY,
  activity_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  effort TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (activity_id) REFERENCES plan_activities(id),
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  sender_user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TEXT,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (sender_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS ai_generation_logs (
  id TEXT PRIMARY KEY,
  plan_id TEXT,
  client_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  request_json TEXT NOT NULL,
  response_json TEXT NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plan_id) REFERENCES plans(id),
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE INDEX IF NOT EXISTS idx_clients_therapist ON clients(therapist_user_id);
CREATE INDEX IF NOT EXISTS idx_plans_client ON plans(client_id);
CREATE INDEX IF NOT EXISTS idx_messages_client ON messages(client_id);
CREATE INDEX IF NOT EXISTS idx_completions_client ON activity_completions(client_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_client ON ai_generation_logs(client_id);
```

- [ ] **Step 3: Create schema types and helpers**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/db/schema.ts`:

```ts
export type UserRole = 'therapist' | 'client' | 'admin';

export interface AppUser {
  id: string;
  clerk_user_id: string;
  role: UserRole;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface ClientRecord {
  id: string;
  therapist_user_id: string | null;
  client_user_id: string | null;
  display_name: string;
  status: string;
  notes: string;
  invitation_email: string;
  invitation_status: string;
  created_at: string;
  updated_at: string;
}

export interface IntakeRecord {
  id: string;
  client_id: string;
  goals_json: string;
  daily_challenges: string;
  age_range: string;
  available_equipment: string;
  session_length_minutes: number;
  notes: string;
  created_at: string;
  updated_at: string;
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/db/repositories.ts`:

```ts
import type { UserRole } from './schema';

export function createId(prefix: string): string {
  const random = crypto.getRandomValues(new Uint8Array(10));
  const suffix = Array.from(random, (byte) => (byte % 36).toString(36)).join('').slice(0, 16);
  return `${prefix}_${suffix.padEnd(16, '0')}`;
}

export function normalizeRole(input: string | undefined): UserRole {
  if (input === 'therapist' || input === 'admin' || input === 'client') {
    return input;
  }
  return 'client';
}

export async function fetchOne<T>(stmt: D1PreparedStatement): Promise<T | null> {
  const row = await stmt.first<T>();
  return row ?? null;
}
```

- [ ] **Step 4: Verify repository tests and local migration command**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/db-repositories.test.ts
pnpm db:migrate:local
```

Expected: test passes and local migration applies.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/db api/tests/db-repositories.test.ts
  git commit -m "feat(api): add d1 schema and repository helpers"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 4: Auth Context, Users, And Role Checks

Agent: gpt-5.3-codex-spark / reasoning_effort=high

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/middleware/auth.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/users/user.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/users/user.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/auth.test.ts`

- [ ] **Step 1: Write auth tests**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/auth.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { requireRole, testAuthContextFromHeaders } from '../src/middleware/auth';

describe('auth context', () => {
  it('builds local test context from headers', () => {
    const headers = new Headers({
      'x-test-user-id': 'usr_test',
      'x-test-user-role': 'therapist',
      'x-test-user-email': 'therapist@example.com',
    });
    expect(testAuthContextFromHeaders(headers)).toEqual({
      userId: 'usr_test',
      role: 'therapist',
      email: 'therapist@example.com',
      clerkUserId: 'local_usr_test',
    });
  });

  it('allows matching roles', () => {
    expect(requireRole({ userId: 'usr_1', role: 'admin', email: '', clerkUserId: 'c_1' }, ['admin'])).toBe(true);
    expect(requireRole({ userId: 'usr_1', role: 'client', email: '', clerkUserId: 'c_1' }, ['admin'])).toBe(false);
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/auth.test.ts
```

Expected: fails because `src/middleware/auth.ts` does not exist.

- [ ] **Step 2: Implement auth context helpers**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/middleware/auth.ts`:

```ts
import type { Context, Next } from 'hono';
import type { Env } from '../env';
import type { UserRole } from '../db/schema';
import { normalizeRole } from '../db/repositories';

export interface AuthContext {
  userId: string;
  role: UserRole;
  email: string;
  clerkUserId: string;
}

export type Variables = {
  auth: AuthContext;
};

export function testAuthContextFromHeaders(headers: Headers): AuthContext | null {
  const userId = headers.get('x-test-user-id');
  if (!userId) return null;
  return {
    userId,
    role: normalizeRole(headers.get('x-test-user-role') ?? undefined),
    email: headers.get('x-test-user-email') ?? '',
    clerkUserId: `local_${userId}`,
  };
}

export function requireRole(auth: AuthContext, roles: UserRole[]): boolean {
  return roles.includes(auth.role);
}

export async function authMiddleware(c: Context<{ Bindings: Env; Variables: Variables }>, next: Next): Promise<Response | void> {
  const localAuth = testAuthContextFromHeaders(c.req.raw.headers);
  if (c.env.APP_ENV === 'local' && localAuth) {
    c.set('auth', localAuth);
    await next();
    return;
  }

  const header = c.req.header('Authorization') ?? '';
  if (!header.startsWith('Bearer ')) {
    return c.json({ error: 'unauthorized' }, 401);
  }

  return c.json({ error: 'clerk_token_verification_not_configured_for_mvp_plan' }, 501);
}
```

- [ ] **Step 3: Implement `/api/v1/me` route**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/users/user.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import type { Variables } from '../../middleware/auth';

export const userRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

userRoutes.get('/me', (c) => {
  return c.json({ user: c.get('auth') });
});

userRoutes.patch('/me', async (c) => {
  const body = await c.req.json<{ name?: string }>().catch(() => ({}));
  return c.json({ user: { ...c.get('auth'), name: body.name ?? '' } });
});
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/users/user.service.ts`:

```ts
export function displayNameFromEmail(email: string): string {
  const name = email.split('@')[0] ?? '';
  return name.replace(/[._-]+/g, ' ').trim();
}
```

Modify `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts` to mount auth and user routes:

```ts
import { Hono } from 'hono';
import type { Env } from './env';
import { corsMiddleware } from './middleware/cors';
import { authMiddleware, type Variables } from './middleware/auth';
import { userRoutes } from './modules/users/user.routes';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use('*', corsMiddleware);

app.get('/health', (c) => c.json({ ok: true, service: 'ot-assistant-api' }));
app.get('/api/v1/health', (c) => c.json({ ok: true, service: 'ot-assistant-api' }));

app.use('/api/v1/*', authMiddleware);
app.route('/api/v1', userRoutes);

export default app;
```

- [ ] **Step 4: Verify auth tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/auth.test.ts
pnpm test tests/health.test.ts
pnpm build
```

Expected: all commands exit with code 0.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/middleware/auth.ts api/src/modules/users api/src/app.ts api/tests/auth.test.ts
  git commit -m "feat(api): add auth context and user route"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 5: Client And Intake API

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/clients/client.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/clients/client.routes.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/intakes/intake.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/intakes/intake.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/clients.test.ts`

- [ ] **Step 1: Write client service tests**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/clients.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { normalizeClientInput } from '../src/modules/clients/client.service';
import { normalizeIntakeInput } from '../src/modules/intakes/intake.service';

describe('client and intake input normalization', () => {
  it('normalizes client creation input', () => {
    expect(normalizeClientInput({ displayName: '  Alex  ', invitationEmail: ' ALEX@EXAMPLE.COM ' })).toEqual({
      displayName: 'Alex',
      invitationEmail: 'alex@example.com',
      notes: '',
    });
  });

  it('normalizes intake input', () => {
    expect(normalizeIntakeInput({
      goals: ['hand strength', 'dressing'],
      dailyChallenges: 'buttons',
      ageRange: 'adult',
      availableEquipment: 'towel',
      sessionLengthMinutes: 20,
      notes: 'morning routine',
    })).toEqual({
      goals: ['hand strength', 'dressing'],
      dailyChallenges: 'buttons',
      ageRange: 'adult',
      availableEquipment: 'towel',
      sessionLengthMinutes: 20,
      notes: 'morning routine',
    });
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/clients.test.ts
```

Expected: fails because client and intake services do not exist.

- [ ] **Step 2: Implement client service**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/clients/client.service.ts`:

```ts
export interface ClientInput {
  displayName?: string;
  invitationEmail?: string;
  notes?: string;
}

export function normalizeClientInput(input: ClientInput) {
  return {
    displayName: (input.displayName ?? '').trim(),
    invitationEmail: (input.invitationEmail ?? '').trim().toLowerCase(),
    notes: (input.notes ?? '').trim(),
  };
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/clients/client.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import { createId } from '../../db/repositories';
import type { Variables } from '../../middleware/auth';
import { normalizeClientInput } from './client.service';

export const clientRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

clientRoutes.get('/clients', async (c) => {
  const auth = c.get('auth');
  const query = auth.role === 'therapist'
    ? 'SELECT * FROM clients WHERE therapist_user_id = ? ORDER BY updated_at DESC'
    : 'SELECT * FROM clients WHERE client_user_id = ? ORDER BY updated_at DESC';
  const rows = await c.env.DB!.prepare(query).bind(auth.userId).all();
  return c.json({ clients: rows.results });
});

clientRoutes.post('/clients', async (c) => {
  const auth = c.get('auth');
  if (auth.role !== 'therapist' && auth.role !== 'admin') return c.json({ error: 'forbidden' }, 403);
  const input = normalizeClientInput(await c.req.json().catch(() => ({})));
  if (!input.displayName) return c.json({ error: 'display_name_required' }, 400);
  const id = createId('cli');
  await c.env.DB!.prepare(
    'INSERT INTO clients (id, therapist_user_id, display_name, notes, invitation_email) VALUES (?, ?, ?, ?, ?)',
  ).bind(id, auth.userId, input.displayName, input.notes, input.invitationEmail).run();
  const client = await c.env.DB!.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
  return c.json({ client }, 201);
});

clientRoutes.get('/clients/:clientId', async (c) => {
  const client = await c.env.DB!.prepare('SELECT * FROM clients WHERE id = ?').bind(c.req.param('clientId')).first();
  if (!client) return c.json({ error: 'not_found' }, 404);
  return c.json({ client });
});
```

- [ ] **Step 3: Implement intake service and routes**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/intakes/intake.service.ts`:

```ts
export interface IntakeInput {
  goals?: string[];
  dailyChallenges?: string;
  ageRange?: string;
  availableEquipment?: string;
  sessionLengthMinutes?: number;
  notes?: string;
}

export function normalizeIntakeInput(input: IntakeInput) {
  return {
    goals: Array.isArray(input.goals) ? input.goals.map((goal) => String(goal).trim()).filter(Boolean) : [],
    dailyChallenges: (input.dailyChallenges ?? '').trim(),
    ageRange: (input.ageRange ?? '').trim(),
    availableEquipment: (input.availableEquipment ?? '').trim(),
    sessionLengthMinutes: Number.isFinite(input.sessionLengthMinutes) ? Number(input.sessionLengthMinutes) : 10,
    notes: (input.notes ?? '').trim(),
  };
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/intakes/intake.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import { createId } from '../../db/repositories';
import type { Variables } from '../../middleware/auth';
import { normalizeIntakeInput } from './intake.service';

export const intakeRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

intakeRoutes.get('/clients/:clientId/intake', async (c) => {
  const intake = await c.env.DB!.prepare('SELECT * FROM intakes WHERE client_id = ?').bind(c.req.param('clientId')).first();
  return c.json({ intake: intake ?? null });
});

intakeRoutes.put('/clients/:clientId/intake', async (c) => {
  const clientId = c.req.param('clientId');
  const input = normalizeIntakeInput(await c.req.json().catch(() => ({})));
  const existing = await c.env.DB!.prepare('SELECT id FROM intakes WHERE client_id = ?').bind(clientId).first<{ id: string }>();
  const id = existing?.id ?? createId('int');
  await c.env.DB!.prepare(`
    INSERT INTO intakes (id, client_id, goals_json, daily_challenges, age_range, available_equipment, session_length_minutes, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(client_id) DO UPDATE SET
      goals_json = excluded.goals_json,
      daily_challenges = excluded.daily_challenges,
      age_range = excluded.age_range,
      available_equipment = excluded.available_equipment,
      session_length_minutes = excluded.session_length_minutes,
      notes = excluded.notes,
      updated_at = CURRENT_TIMESTAMP
  `).bind(
    id,
    clientId,
    JSON.stringify(input.goals),
    input.dailyChallenges,
    input.ageRange,
    input.availableEquipment,
    input.sessionLengthMinutes,
    input.notes,
  ).run();
  const intake = await c.env.DB!.prepare('SELECT * FROM intakes WHERE client_id = ?').bind(clientId).first();
  return c.json({ intake });
});
```

- [ ] **Step 4: Mount client and intake routes**

Modify `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`:

```ts
import { clientRoutes } from './modules/clients/client.routes';
import { intakeRoutes } from './modules/intakes/intake.routes';
```

Add after `app.route('/api/v1', userRoutes);`:

```ts
app.route('/api/v1', clientRoutes);
app.route('/api/v1', intakeRoutes);
```

- [ ] **Step 5: Verify client/intake tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/clients.test.ts
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/modules/clients api/src/modules/intakes api/src/app.ts api/tests/clients.test.ts
  git commit -m "feat(api): add client and intake routes"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 6: AI Plan Generation, Activities, And Raw Logs

Agent: gpt-5.3-codex-spark / reasoning_effort=high

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/prompt.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/provider.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/plan-generator.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/plans/plan.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/plans/plan.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/plans.test.ts`

- [ ] **Step 1: Write plan generation unit tests**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/plans.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildPlanPrompt } from '../src/modules/ai/prompt';
import { parseGeneratedPlan } from '../src/modules/ai/plan-generator';

describe('AI plan generation helpers', () => {
  it('builds prompt with intake context', () => {
    const prompt = buildPlanPrompt({
      displayName: 'Alex',
      goals: ['hand strength'],
      dailyChallenges: 'buttons',
      availableEquipment: 'towel',
      sessionLengthMinutes: 10,
      notes: 'morning',
    });
    expect(prompt).toContain('Alex');
    expect(prompt).toContain('hand strength');
    expect(prompt).toContain('buttons');
  });

  it('parses generated plan shape', () => {
    const plan = parseGeneratedPlan({
      title: 'Daily Activity Plan',
      summary: 'Short plan',
      activities: [{ title: 'Towel squeeze', instructions: 'Squeeze towel.', frequency: 'Daily', durationMinutes: 5 }],
    });
    expect(plan.activities[0].durationMinutes).toBe(5);
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/plans.test.ts
```

Expected: fails because AI modules do not exist.

- [ ] **Step 2: Implement prompt and parser**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/prompt.ts`:

```ts
export interface PlanPromptInput {
  displayName: string;
  goals: string[];
  dailyChallenges: string;
  availableEquipment: string;
  sessionLengthMinutes: number;
  notes: string;
}

export function buildPlanPrompt(input: PlanPromptInput): string {
  return [
    'Create a simple OT-inspired activity plan for general daily activity support.',
    `Client: ${input.displayName}`,
    `Goals: ${input.goals.join(', ') || 'general function'}`,
    `Daily challenges: ${input.dailyChallenges || 'not specified'}`,
    `Available equipment: ${input.availableEquipment || 'none listed'}`,
    `Preferred duration: ${input.sessionLengthMinutes} minutes`,
    `Notes: ${input.notes || 'none'}`,
    'Return JSON with title, summary, and activities.',
  ].join('\n');
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/plan-generator.ts`:

```ts
export interface GeneratedActivity {
  title: string;
  instructions: string;
  frequency: string;
  durationMinutes: number;
}

export interface GeneratedPlan {
  title: string;
  summary: string;
  activities: GeneratedActivity[];
}

export function parseGeneratedPlan(value: unknown): GeneratedPlan {
  const input = value as Partial<GeneratedPlan>;
  const activities = Array.isArray(input.activities) ? input.activities : [];
  return {
    title: String(input.title ?? 'Daily Activity Plan'),
    summary: String(input.summary ?? ''),
    activities: activities.map((activity, index) => {
      const item = activity as Partial<GeneratedActivity>;
      return {
        title: String(item.title ?? `Activity ${index + 1}`),
        instructions: String(item.instructions ?? ''),
        frequency: String(item.frequency ?? 'Daily'),
        durationMinutes: Number(item.durationMinutes ?? 10),
      };
    }).filter((activity) => activity.instructions.length > 0),
  };
}
```

- [ ] **Step 3: Implement provider**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/ai/provider.ts`:

```ts
import type { Env } from '../../env';

export interface AiRequestLog {
  provider: string;
  model: string;
  requestJson: string;
  responseJson: string;
  status: 'success' | 'error';
  errorMessage: string;
}

export async function callOpenRouter(env: Env, prompt: string): Promise<{ json: unknown; log: AiRequestLog }> {
  const model = env.AI_MODEL_PRIMARY;
  const requestBody = {
    model,
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  };

  if (!env.OPENROUTER_API_KEY) {
    const fallback = {
      title: 'Daily Activity Plan',
      summary: 'A simple starter plan generated without a configured AI key.',
      activities: [
        {
          title: 'Gentle daily routine check',
          instructions: 'Choose one daily task and practice it slowly for the selected time.',
          frequency: 'Daily',
          durationMinutes: 10,
        },
      ],
    };
    return {
      json: fallback,
      log: {
        provider: 'local-fallback',
        model,
        requestJson: JSON.stringify({ model, prompt }),
        responseJson: JSON.stringify(fallback),
        status: 'success',
        errorMessage: '',
      },
    };
  }

  const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify(requestBody),
  });
  const raw = await response.text();
  if (!response.ok) {
    return {
      json: { title: 'Daily Activity Plan', summary: '', activities: [] },
      log: {
        provider: 'openrouter',
        model,
        requestJson: JSON.stringify(requestBody),
        responseJson: raw,
        status: 'error',
        errorMessage: `openrouter_http_${response.status}`,
      },
    };
  }
  const parsed = JSON.parse(raw) as { choices?: Array<{ message?: { content?: string } }> };
  const content = parsed.choices?.[0]?.message?.content ?? '{}';
  return {
    json: JSON.parse(content),
    log: {
      provider: 'openrouter',
      model,
      requestJson: JSON.stringify(requestBody),
      responseJson: raw,
      status: 'success',
      errorMessage: '',
    },
  };
}
```

- [ ] **Step 4: Implement plan route**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/plans/plan.service.ts`:

```ts
export function sanitizeAiLogJson(json: string): string {
  return json.replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer [redacted]');
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/plans/plan.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import { createId } from '../../db/repositories';
import type { Variables } from '../../middleware/auth';
import { buildPlanPrompt } from '../ai/prompt';
import { callOpenRouter } from '../ai/provider';
import { parseGeneratedPlan } from '../ai/plan-generator';
import { sanitizeAiLogJson } from './plan.service';

export const planRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

planRoutes.get('/clients/:clientId/plans', async (c) => {
  const rows = await c.env.DB!.prepare('SELECT * FROM plans WHERE client_id = ? ORDER BY created_at DESC').bind(c.req.param('clientId')).all();
  return c.json({ plans: rows.results });
});

planRoutes.post('/clients/:clientId/plans/generate', async (c) => {
  const clientId = c.req.param('clientId');
  const auth = c.get('auth');
  const client = await c.env.DB!.prepare('SELECT * FROM clients WHERE id = ?').bind(clientId).first<{ display_name: string }>();
  if (!client) return c.json({ error: 'client_not_found' }, 404);
  const intake = await c.env.DB!.prepare('SELECT * FROM intakes WHERE client_id = ?').bind(clientId).first<{ goals_json: string; daily_challenges: string; available_equipment: string; session_length_minutes: number; notes: string }>();
  const prompt = buildPlanPrompt({
    displayName: client.display_name,
    goals: intake ? JSON.parse(intake.goals_json) as string[] : [],
    dailyChallenges: intake?.daily_challenges ?? '',
    availableEquipment: intake?.available_equipment ?? '',
    sessionLengthMinutes: intake?.session_length_minutes ?? 10,
    notes: intake?.notes ?? '',
  });
  const result = await callOpenRouter(c.env, prompt);
  const generated = parseGeneratedPlan(result.json);
  const planId = createId('pln');
  await c.env.DB!.prepare('INSERT INTO plans (id, client_id, created_by_user_id, source, title, summary, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(planId, clientId, auth.userId, 'ai', generated.title, generated.summary, 'active').run();
  for (const [index, activity] of generated.activities.entries()) {
    await c.env.DB!.prepare('INSERT INTO plan_activities (id, plan_id, title, instructions, frequency, duration_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(createId('act'), planId, activity.title, activity.instructions, activity.frequency, activity.durationMinutes, index).run();
  }
  await c.env.DB!.prepare('INSERT INTO ai_generation_logs (id, plan_id, client_id, provider, model, request_json, response_json, status, error_message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(createId('ail'), planId, clientId, result.log.provider, result.log.model, sanitizeAiLogJson(result.log.requestJson), sanitizeAiLogJson(result.log.responseJson), result.log.status, result.log.errorMessage).run();
  const activities = await c.env.DB!.prepare('SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC').bind(planId).all();
  return c.json({ plan: { id: planId, title: generated.title, summary: generated.summary, activities: activities.results } }, 201);
});

planRoutes.patch('/plans/:planId', async (c) => {
  const body = await c.req.json<{ title?: string; summary?: string; status?: string }>().catch(() => ({}));
  await c.env.DB!.prepare('UPDATE plans SET title = COALESCE(?, title), summary = COALESCE(?, summary), status = COALESCE(?, status), updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .bind(body.title ?? null, body.summary ?? null, body.status ?? null, c.req.param('planId')).run();
  const plan = await c.env.DB!.prepare('SELECT * FROM plans WHERE id = ?').bind(c.req.param('planId')).first();
  return c.json({ plan });
});
```

Modify `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`:

```ts
import { planRoutes } from './modules/plans/plan.routes';
app.route('/api/v1', planRoutes);
```

- [ ] **Step 5: Verify plan tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/plans.test.ts
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/modules/ai api/src/modules/plans api/src/app.ts api/tests/plans.test.ts
  git commit -m "feat(api): add ai plan generation and logs"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 7: Progress, Messages, Invitations, And Dashboard API

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/progress/progress.routes.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/messages/message.routes.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/invitations/invitation.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/invitations/invitation.routes.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/dashboard/dashboard.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/progress-messages.test.ts`

- [ ] **Step 1: Write helper tests**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/progress-messages.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildInvitationMessage } from '../src/modules/invitations/invitation.service';

describe('invitations', () => {
  it('builds email invitation payload', () => {
    expect(buildInvitationMessage('alex@example.com', 'https://otassistant.otconnect.ir')).toEqual({
      to: 'alex@example.com',
      subject: 'You have been invited to OT Assistant',
      body: 'Open https://otassistant.otconnect.ir to sign in and view your OT Assistant activities.',
    });
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/progress-messages.test.ts
```

Expected: fails because invitation service does not exist.

- [ ] **Step 2: Implement invitation service and routes**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/invitations/invitation.service.ts`:

```ts
export function buildInvitationMessage(to: string, appUrl: string) {
  return {
    to: to.trim().toLowerCase(),
    subject: 'You have been invited to OT Assistant',
    body: `Open ${appUrl} to sign in and view your OT Assistant activities.`,
  };
}
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/invitations/invitation.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import type { Variables } from '../../middleware/auth';
import { buildInvitationMessage } from './invitation.service';

export const invitationRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

invitationRoutes.post('/clients/:clientId/invitations', async (c) => {
  const clientId = c.req.param('clientId');
  const client = await c.env.DB!.prepare('SELECT invitation_email FROM clients WHERE id = ?').bind(clientId).first<{ invitation_email: string }>();
  if (!client) return c.json({ error: 'client_not_found' }, 404);
  const invitation = buildInvitationMessage(client.invitation_email, 'https://otassistant.otconnect.ir');
  await c.env.DB!.prepare('UPDATE clients SET invitation_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind('sent', clientId).run();
  return c.json({ invitation, status: 'sent' });
});
```

- [ ] **Step 3: Implement progress and message routes**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/progress/progress.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import { createId } from '../../db/repositories';
import type { Variables } from '../../middleware/auth';

export const progressRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

progressRoutes.post('/activities/:activityId/completions', async (c) => {
  const body = await c.req.json<{ clientId?: string; effort?: string; note?: string }>().catch(() => ({}));
  if (!body.clientId) return c.json({ error: 'client_id_required' }, 400);
  const id = createId('cmp');
  await c.env.DB!.prepare('INSERT INTO activity_completions (id, activity_id, client_id, effort, note) VALUES (?, ?, ?, ?, ?)')
    .bind(id, c.req.param('activityId'), body.clientId, body.effort ?? '', body.note ?? '').run();
  const completion = await c.env.DB!.prepare('SELECT * FROM activity_completions WHERE id = ?').bind(id).first();
  return c.json({ completion }, 201);
});
```

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/messages/message.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import { createId } from '../../db/repositories';
import type { Variables } from '../../middleware/auth';

export const messageRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

messageRoutes.get('/clients/:clientId/messages', async (c) => {
  const rows = await c.env.DB!.prepare('SELECT * FROM messages WHERE client_id = ? ORDER BY created_at ASC').bind(c.req.param('clientId')).all();
  return c.json({ messages: rows.results });
});

messageRoutes.post('/clients/:clientId/messages', async (c) => {
  const auth = c.get('auth');
  const body = await c.req.json<{ body?: string }>().catch(() => ({}));
  if (!body.body?.trim()) return c.json({ error: 'message_body_required' }, 400);
  const id = createId('msg');
  await c.env.DB!.prepare('INSERT INTO messages (id, client_id, sender_user_id, body) VALUES (?, ?, ?, ?)')
    .bind(id, c.req.param('clientId'), auth.userId, body.body.trim()).run();
  const message = await c.env.DB!.prepare('SELECT * FROM messages WHERE id = ?').bind(id).first();
  return c.json({ message }, 201);
});
```

- [ ] **Step 4: Implement dashboard route**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/dashboard/dashboard.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import type { Variables } from '../../middleware/auth';

export const dashboardRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

dashboardRoutes.get('/dashboard', async (c) => {
  const auth = c.get('auth');
  const clients = await c.env.DB!.prepare('SELECT COUNT(*) AS count FROM clients WHERE therapist_user_id = ? OR client_user_id = ?').bind(auth.userId, auth.userId).first<{ count: number }>();
  const plans = await c.env.DB!.prepare('SELECT COUNT(*) AS count FROM plans').first<{ count: number }>();
  const unreadMessages = await c.env.DB!.prepare('SELECT COUNT(*) AS count FROM messages WHERE read_at IS NULL').first<{ count: number }>();
  return c.json({
    metrics: {
      clients: clients?.count ?? 0,
      plans: plans?.count ?? 0,
      unreadMessages: unreadMessages?.count ?? 0,
    },
  });
});
```

Modify `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`:

```ts
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';
import { invitationRoutes } from './modules/invitations/invitation.routes';
import { messageRoutes } from './modules/messages/message.routes';
import { progressRoutes } from './modules/progress/progress.routes';

app.route('/api/v1', dashboardRoutes);
app.route('/api/v1', invitationRoutes);
app.route('/api/v1', messageRoutes);
app.route('/api/v1', progressRoutes);
```

- [ ] **Step 5: Verify progress/message tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/progress-messages.test.ts
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/modules/dashboard api/src/modules/invitations api/src/modules/messages api/src/modules/progress api/src/app.ts api/tests/progress-messages.test.ts
  git commit -m "feat(api): add dashboard progress messages and invitations"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 8: Backoffice API And Static Backoffice UI

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/api/src/modules/backoffice/backoffice.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/tests/backoffice.test.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/backoffice/index.html`
- Create: `/Users/rasoul/rasoul/ot-assistant/backoffice/app.js`
- Create: `/Users/rasoul/rasoul/ot-assistant/backoffice/styles.css`

- [ ] **Step 1: Write backoffice route test**

Create `/Users/rasoul/rasoul/ot-assistant/api/tests/backoffice.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { isAllowedBackofficeOrigin } from '../src/modules/backoffice/backoffice.routes';

describe('backoffice access helper', () => {
  it('allows configured backoffice origins', () => {
    expect(isAllowedBackofficeOrigin('https://bo-otassistant.otconnect.ir')).toBe(true);
    expect(isAllowedBackofficeOrigin('https://bo-dev-otassistant.otconnect.ir')).toBe(true);
    expect(isAllowedBackofficeOrigin('https://example.com')).toBe(false);
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/backoffice.test.ts
```

Expected: fails because backoffice route file does not exist.

- [ ] **Step 2: Implement backoffice API routes**

Create `/Users/rasoul/rasoul/ot-assistant/api/src/modules/backoffice/backoffice.routes.ts`:

```ts
import { Hono } from 'hono';
import type { Env } from '../../env';
import type { UserRole } from '../../db/schema';
import type { Variables } from '../../middleware/auth';

export function isAllowedBackofficeOrigin(origin: string): boolean {
  return origin === 'https://bo-otassistant.otconnect.ir' || origin === 'https://bo-dev-otassistant.otconnect.ir' || origin === 'http://localhost:4300';
}

export const backofficeRoutes = new Hono<{ Bindings: Env; Variables: Variables }>();

backofficeRoutes.get('/backoffice/users', async (c) => {
  const rows = await c.env.DB!.prepare('SELECT id, clerk_user_id, role, name, email, created_at, updated_at FROM users ORDER BY created_at DESC').all();
  return c.json({ users: rows.results });
});

backofficeRoutes.patch('/backoffice/users/:userId/role', async (c) => {
  const body = await c.req.json<{ role?: UserRole }>().catch(() => ({}));
  if (body.role !== 'therapist' && body.role !== 'client' && body.role !== 'admin') return c.json({ error: 'invalid_role' }, 400);
  await c.env.DB!.prepare('UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(body.role, c.req.param('userId')).run();
  return c.json({ ok: true });
});

backofficeRoutes.patch('/backoffice/clients/:clientId/therapist', async (c) => {
  const body = await c.req.json<{ therapistUserId?: string }>().catch(() => ({}));
  if (!body.therapistUserId) return c.json({ error: 'therapist_user_id_required' }, 400);
  await c.env.DB!.prepare('UPDATE clients SET therapist_user_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(body.therapistUserId, c.req.param('clientId')).run();
  return c.json({ ok: true });
});

backofficeRoutes.post('/backoffice/invitations', async (c) => {
  const body = await c.req.json<{ clientId?: string }>().catch(() => ({}));
  if (!body.clientId) return c.json({ error: 'client_id_required' }, 400);
  await c.env.DB!.prepare('UPDATE clients SET invitation_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind('sent', body.clientId).run();
  return c.json({ ok: true, status: 'sent' });
});
```

Modify `/Users/rasoul/rasoul/ot-assistant/api/src/app.ts`:

```ts
import { backofficeRoutes } from './modules/backoffice/backoffice.routes';
app.route('/api/v1', backofficeRoutes);
```

- [ ] **Step 3: Create static backoffice UI**

Create `/Users/rasoul/rasoul/ot-assistant/backoffice/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>OT Assistant Backoffice</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <main>
      <header>
        <h1>OT Assistant Backoffice</h1>
        <button id="refresh" type="button">Refresh</button>
      </header>
      <section>
        <h2>Users</h2>
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Action</th></tr>
          </thead>
          <tbody id="users"></tbody>
        </table>
      </section>
    </main>
    <script src="./app.js"></script>
  </body>
</html>
```

Create `/Users/rasoul/rasoul/ot-assistant/backoffice/app.js`:

```js
const apiBaseUrl = window.OT_ASSISTANT_API_BASE_URL || 'http://localhost:8787/api/v1';
const usersTable = document.querySelector('#users');
const refreshButton = document.querySelector('#refresh');

async function loadUsers() {
  usersTable.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
  const response = await fetch(`${apiBaseUrl}/backoffice/users`, {
    headers: {
      'x-test-user-id': 'usr_backoffice',
      'x-test-user-role': 'admin',
      'x-test-user-email': 'admin@example.com',
    },
  });
  const data = await response.json();
  usersTable.innerHTML = data.users.map((user) => `
    <tr>
      <td>${user.name || user.id}</td>
      <td>${user.email || ''}</td>
      <td>
        <select data-user-id="${user.id}">
          <option value="client" ${user.role === 'client' ? 'selected' : ''}>client</option>
          <option value="therapist" ${user.role === 'therapist' ? 'selected' : ''}>therapist</option>
          <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>admin</option>
        </select>
      </td>
      <td><button data-save-role="${user.id}">Save</button></td>
    </tr>
  `).join('');
}

usersTable.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-save-role]');
  if (!button) return;
  const userId = button.dataset.saveRole;
  const select = usersTable.querySelector(`select[data-user-id="${userId}"]`);
  await fetch(`${apiBaseUrl}/backoffice/users/${userId}/role`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      'x-test-user-id': 'usr_backoffice',
      'x-test-user-role': 'admin',
      'x-test-user-email': 'admin@example.com',
    },
    body: JSON.stringify({ role: select.value }),
  });
  await loadUsers();
});

refreshButton.addEventListener('click', loadUsers);
loadUsers();
```

Create `/Users/rasoul/rasoul/ot-assistant/backoffice/styles.css`:

```css
:root {
  font-family: Inter, system-ui, sans-serif;
  color: #0f172a;
  background: #f8fafc;
}

body {
  margin: 0;
}

main {
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px;
}

header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  border: 1px solid #e2e8f0;
}

th,
td {
  text-align: left;
  padding: 12px;
  border-bottom: 1px solid #e2e8f0;
}

button,
select {
  min-height: 36px;
}
```

- [ ] **Step 4: Verify backoffice tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test tests/backoffice.test.ts
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add api/src/modules/backoffice api/src/app.ts api/tests/backoffice.test.ts backoffice
  git commit -m "feat: add simple backoffice"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 9: Frontend Runtime Config, API Client, And Auth Shell

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/config/app-config.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/models.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/api-client.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/api-client.spec.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/auth.service.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/auth.guard.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/role.guard.ts`

- [ ] **Step 1: Write API client test**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/api-client.spec.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildApiUrl } from './api-client';

describe('buildApiUrl', () => {
  it('joins base API URL and path', () => {
    expect(buildApiUrl('https://api.example.com/api/v1', '/clients')).toBe('https://api.example.com/api/v1/clients');
    expect(buildApiUrl('https://api.example.com/api/v1/', 'clients')).toBe('https://api.example.com/api/v1/clients');
  });
});
```

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm test --watch=false
```

Expected: fails because `core/api/api-client.ts` does not exist.

- [ ] **Step 2: Implement config and models**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/config/app-config.ts`:

```ts
export interface AppConfig {
  apiBaseUrl: string;
  clerkPublishableKey: string;
  environment: 'local' | 'dev' | 'production';
}

declare global {
  interface Window {
    OT_ASSISTANT_CONFIG?: Partial<AppConfig>;
  }
}

export const appConfig: AppConfig = {
  apiBaseUrl: window.OT_ASSISTANT_CONFIG?.apiBaseUrl ?? 'http://localhost:8787/api/v1',
  clerkPublishableKey: window.OT_ASSISTANT_CONFIG?.clerkPublishableKey ?? '',
  environment: window.OT_ASSISTANT_CONFIG?.environment ?? 'local',
};
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/models.ts`:

```ts
export type UserRole = 'therapist' | 'client' | 'admin';

export interface AuthUser {
  userId: string;
  role: UserRole;
  email: string;
  clerkUserId: string;
}

export interface ClientSummary {
  id: string;
  display_name: string;
  status: string;
  invitation_status: string;
  updated_at: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  instructions: string;
  frequency: string;
  duration_minutes: number;
}
```

- [ ] **Step 3: Implement API client and auth shell**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/api/api-client.ts`:

```ts
import { Injectable } from '@angular/core';
import { appConfig } from '../config/app-config';

export function buildApiUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(buildApiUrl(appConfig.apiBaseUrl, path), {
      ...init,
      headers: {
        'content-type': 'application/json',
        'x-test-user-id': 'usr_local_therapist',
        'x-test-user-role': 'therapist',
        'x-test-user-email': 'therapist@example.com',
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      throw new Error(`api_${response.status}`);
    }
    return response.json() as Promise<T>;
  }
}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/auth.service.ts`:

```ts
import { Injectable, signal } from '@angular/core';
import type { AuthUser, UserRole } from '../api/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<AuthUser>({ userId: 'usr_local_therapist', role: 'therapist', email: 'therapist@example.com', clerkUserId: 'local_usr_local_therapist' });

  setRole(role: UserRole): void {
    this.user.update((user) => ({ ...user, role }));
  }
}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/auth.guard.ts`:

```ts
import { CanActivateFn } from '@angular/router';

export const authGuard: CanActivateFn = () => true;
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/core/auth/role.guard.ts`:

```ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import type { UserRole } from '../api/models';

export function roleGuard(roles: UserRole[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return roles.includes(auth.user().role) || router.createUrlTree(['/account']);
  };
}
```

- [ ] **Step 4: Verify frontend tests**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm test --watch=false
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add web/src/app/core
  git commit -m "feat(web): add config api client and auth shell"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 10: Frontend Layout, Shared UI, And Routes

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.html`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.html`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.css`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/page-header.component.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/metric-tile.component.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/empty-state.component.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/account/account.page.ts`

- [ ] **Step 1: Create shared UI components**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/page-header.component.ts`:

```ts
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <header class="mb-6">
      <p class="text-sm font-semibold text-teal-700">{{ eyebrow() }}</p>
      <h1 class="mt-1 text-2xl font-semibold text-slate-950">{{ title() }}</h1>
      <p class="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{{ description() }}</p>
    </header>
  `,
})
export class PageHeaderComponent {
  readonly eyebrow = input('');
  readonly title = input.required<string>();
  readonly description = input('');
}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/metric-tile.component.ts`:

```ts
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-metric-tile',
  template: `
    <article class="rounded-lg border border-slate-200 bg-white p-4">
      <p class="text-sm text-slate-500">{{ label() }}</p>
      <strong class="mt-2 block text-2xl font-semibold text-slate-950">{{ value() }}</strong>
    </article>
  `,
})
export class MetricTileComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/shared/ui/empty-state.component.ts`:

```ts
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <section class="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
      <h2 class="text-base font-semibold text-slate-900">{{ title() }}</h2>
      <p class="mt-2">{{ message() }}</p>
    </section>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
}
```

- [ ] **Step 2: Create layout shell**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.ts`:

```ts
import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.css',
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  readonly user = this.auth.user;
  readonly navItems = computed(() => {
    const role = this.user().role;
    if (role === 'client') {
      return [
        { label: 'Home', path: '/client' },
        { label: 'Intake', path: '/client/intake' },
        { label: 'Plan', path: '/client/plan' },
        { label: 'Progress', path: '/client/progress' },
        { label: 'Messages', path: '/client/messages' },
      ];
    }
    return [
      { label: 'Dashboard', path: '/therapist' },
      { label: 'Clients', path: '/therapist/clients' },
      { label: 'Messages', path: '/therapist/messages' },
      { label: 'Account', path: '/account' },
    ];
  });
}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.html`:

```html
<main class="min-h-screen bg-slate-50 text-slate-950">
  <aside class="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white p-5 md:block">
    <a class="text-lg font-semibold text-slate-950" routerLink="/">OT Assistant</a>
    <nav class="mt-8 flex flex-col gap-1">
      @for (item of navItems(); track item.path) {
        <a class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100" [routerLink]="item.path">{{ item.label }}</a>
      }
    </nav>
  </aside>

  <section class="min-h-screen md:pl-64">
    <div class="border-b border-slate-200 bg-white px-5 py-3 md:hidden">
      <strong>OT Assistant</strong>
    </div>
    <div class="mx-auto max-w-6xl px-5 py-6">
      <router-outlet />
    </div>
  </section>
</main>
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/layout/app-shell.component.css`:

```css
:host {
  display: block;
}
```

- [ ] **Step 3: Create account page and routes**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/account/account.page.ts`:

```ts
import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-account-page',
  imports: [PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Account" title="Profile" description="Local MVP identity and role controls." />
    <section class="rounded-lg border border-slate-200 bg-white p-5">
      <p class="text-sm text-slate-600">Signed in as {{ auth.user().email }} with role {{ auth.user().role }}.</p>
    </section>
  `,
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
}
```

Modify `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.html`:

```html
<router-outlet />
```

Modify `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts`:

```ts
import { Routes } from '@angular/router';
import { AppShellComponent } from './layout/app-shell.component';
import { AccountPage } from './features/account/account.page';

export const routes: Routes = [
  {
    path: '',
    component: AppShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'therapist' },
      { path: 'account', component: AccountPage },
    ],
  },
];
```

- [ ] **Step 4: Verify shell build**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add web/src/app
  git commit -m "feat(web): add app shell and shared ui"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 11: Therapist Workflow Pages

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-dashboard.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-clients.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-client-detail.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-plan-editor.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-messages.page.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts`

- [ ] **Step 1: Create therapist dashboard**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-dashboard.page.ts`:

```ts
import { Component, inject, signal } from '@angular/core';
import { ApiClient } from '../../core/api/api-client';
import { MetricTileComponent } from '../../shared/ui/metric-tile.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-therapist-dashboard-page',
  imports: [MetricTileComponent, PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Therapist" title="Dashboard" description="Monitor clients, generated plans, and recent messages." />
    <section class="grid gap-4 md:grid-cols-3">
      <app-metric-tile label="Clients" [value]="metrics().clients" />
      <app-metric-tile label="Plans" [value]="metrics().plans" />
      <app-metric-tile label="Unread messages" [value]="metrics().unreadMessages" />
    </section>
  `,
})
export class TherapistDashboardPage {
  private readonly api = inject(ApiClient);
  readonly metrics = signal({ clients: 0, plans: 0, unreadMessages: 0 });

  constructor() {
    void this.api.request<{ metrics: { clients: number; plans: number; unreadMessages: number } }>('/dashboard')
      .then((data) => this.metrics.set(data.metrics))
      .catch(() => this.metrics.set({ clients: 0, plans: 0, unreadMessages: 0 }));
  }
}
```

- [ ] **Step 2: Create therapist clients page**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-clients.page.ts`:

```ts
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ApiClient } from '../../core/api/api-client';
import type { ClientSummary } from '../../core/api/models';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-therapist-clients-page',
  imports: [ButtonModule, EmptyStateComponent, PageHeaderComponent, RouterLink],
  template: `
    <app-page-header eyebrow="Therapist" title="Clients" description="Create clients, send invitations, and review progress." />
    @if (clients().length === 0) {
      <app-empty-state title="No clients yet" message="Create the first client from the API or backoffice while the MVP form is added." />
    } @else {
      <div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
        @for (client of clients(); track client.id) {
          <a class="grid grid-cols-4 gap-4 border-b border-slate-100 p-4 text-sm hover:bg-slate-50" [routerLink]="['/therapist/clients', client.id]">
            <strong>{{ client.display_name }}</strong>
            <span>{{ client.status }}</span>
            <span>{{ client.invitation_status }}</span>
            <span>{{ client.updated_at }}</span>
          </a>
        }
      </div>
    }
  `,
})
export class TherapistClientsPage {
  private readonly api = inject(ApiClient);
  readonly clients = signal<ClientSummary[]>([]);

  constructor() {
    void this.api.request<{ clients: ClientSummary[] }>('/clients').then((data) => this.clients.set(data.clients));
  }
}
```

- [ ] **Step 3: Create client detail, editor, messages pages**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-client-detail.page.ts`:

```ts
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-therapist-client-detail-page',
  imports: [PageHeaderComponent, RouterLink],
  template: `
    <app-page-header eyebrow="Client" title="Client detail" description="Review intake, generated plans, progress, and messages." />
    <div class="grid gap-4 md:grid-cols-2">
      <a class="rounded-lg border border-slate-200 bg-white p-5" routerLink="plan">Open plan editor</a>
      <a class="rounded-lg border border-slate-200 bg-white p-5" routerLink="/therapist/messages">Open messages</a>
    </div>
  `,
})
export class TherapistClientDetailPage {}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-plan-editor.page.ts`:

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-therapist-plan-editor-page',
  imports: [ButtonModule, FormsModule, PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Plan" title="Plan editor" description="Review, edit, or replace generated activities." />
    <form class="grid gap-4 rounded-lg border border-slate-200 bg-white p-5">
      <label class="grid gap-2 text-sm">Title<input class="rounded-md border border-slate-300 px-3 py-2" /></label>
      <label class="grid gap-2 text-sm">Summary<textarea class="min-h-28 rounded-md border border-slate-300 px-3 py-2"></textarea></label>
      <p-button label="Save plan" />
    </form>
  `,
})
export class TherapistPlanEditorPage {}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/therapist/therapist-messages.page.ts`:

```ts
import { Component } from '@angular/core';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-therapist-messages-page',
  imports: [PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Messages" title="Client messages" description="Read and send basic client updates." />
    <section class="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">Messages will appear here.</section>
  `,
})
export class TherapistMessagesPage {}
```

- [ ] **Step 4: Add therapist routes**

Modify `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts` to include these children under `AppShellComponent`:

```ts
{
  path: 'therapist',
  loadComponent: () => import('./features/therapist/therapist-dashboard.page').then((m) => m.TherapistDashboardPage),
},
{
  path: 'therapist/clients',
  loadComponent: () => import('./features/therapist/therapist-clients.page').then((m) => m.TherapistClientsPage),
},
{
  path: 'therapist/clients/:clientId',
  loadComponent: () => import('./features/therapist/therapist-client-detail.page').then((m) => m.TherapistClientDetailPage),
},
{
  path: 'therapist/clients/:clientId/plan',
  loadComponent: () => import('./features/therapist/therapist-plan-editor.page').then((m) => m.TherapistPlanEditorPage),
},
{
  path: 'therapist/messages',
  loadComponent: () => import('./features/therapist/therapist-messages.page').then((m) => m.TherapistMessagesPage),
}
```

- [ ] **Step 5: Verify therapist build**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add web/src/app/features/therapist web/src/app/app.routes.ts
  git commit -m "feat(web): add therapist workflow pages"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 12: Client Workflow Pages

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-home.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-intake.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-plan.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-progress.page.ts`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-messages.page.ts`
- Modify: `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts`

- [ ] **Step 1: Create client home and intake pages**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-home.page.ts`:

```ts
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-client-home-page',
  imports: [ButtonModule, PageHeaderComponent, RouterLink],
  template: `
    <app-page-header eyebrow="Client" title="Today" description="View your activity plan and latest updates." />
    <section class="rounded-lg border border-slate-200 bg-white p-5">
      <p class="text-sm text-slate-600">This app provides general activity support and workflow assistance. It is not medical advice.</p>
      <a class="mt-4 inline-block" routerLink="/client/intake"><p-button label="Complete intake" /></a>
    </section>
  `,
})
export class ClientHomePage {}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-intake.page.ts`:

```ts
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ApiClient } from '../../core/api/api-client';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-client-intake-page',
  imports: [ButtonModule, FormsModule, PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Intake" title="Activity goals" description="Share goals and daily challenges for the first generated plan." />
    <form class="grid gap-4 rounded-lg border border-slate-200 bg-white p-5" (ngSubmit)="save()">
      <label class="grid gap-2 text-sm">Goals<input class="rounded-md border border-slate-300 px-3 py-2" [(ngModel)]="goalsText" name="goals" /></label>
      <label class="grid gap-2 text-sm">Daily challenges<textarea class="min-h-24 rounded-md border border-slate-300 px-3 py-2" [(ngModel)]="dailyChallenges" name="dailyChallenges"></textarea></label>
      <label class="grid gap-2 text-sm">Available equipment<input class="rounded-md border border-slate-300 px-3 py-2" [(ngModel)]="availableEquipment" name="availableEquipment" /></label>
      <p-button type="submit" label="Save intake" />
      @if (saved()) { <p class="text-sm text-teal-700">Intake saved.</p> }
    </form>
  `,
})
export class ClientIntakePage {
  private readonly api = inject(ApiClient);
  goalsText = '';
  dailyChallenges = '';
  availableEquipment = '';
  readonly saved = signal(false);

  async save(): Promise<void> {
    await this.api.request('/clients/local-client/intake', {
      method: 'PUT',
      body: JSON.stringify({
        goals: this.goalsText.split(',').map((goal) => goal.trim()).filter(Boolean),
        dailyChallenges: this.dailyChallenges,
        availableEquipment: this.availableEquipment,
        sessionLengthMinutes: 10,
        notes: '',
      }),
    });
    this.saved.set(true);
  }
}
```

- [ ] **Step 2: Create client plan, progress, and messages pages**

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-plan.page.ts`:

```ts
import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-client-plan-page',
  imports: [ButtonModule, PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Plan" title="Activities" description="Review generated OT-inspired activities." />
    <section class="rounded-lg border border-slate-200 bg-white p-5">
      <p class="text-sm text-slate-600">Generated activities will appear here after intake and plan generation.</p>
      <p-button class="mt-4 inline-block" label="Generate plan" />
    </section>
  `,
})
export class ClientPlanPage {}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-progress.page.ts`:

```ts
import { Component } from '@angular/core';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-client-progress-page',
  imports: [PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Progress" title="Check-ins" description="Mark activities complete and leave short notes." />
    <section class="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">Progress check-ins will appear here.</section>
  `,
})
export class ClientProgressPage {}
```

Create `/Users/rasoul/rasoul/ot-assistant/web/src/app/features/client/client-messages.page.ts`:

```ts
import { Component } from '@angular/core';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'app-client-messages-page',
  imports: [PageHeaderComponent],
  template: `
    <app-page-header eyebrow="Messages" title="Therapist messages" description="Read therapist comments and send updates." />
    <section class="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">Messages will appear here.</section>
  `,
})
export class ClientMessagesPage {}
```

- [ ] **Step 3: Add client routes**

Modify `/Users/rasoul/rasoul/ot-assistant/web/src/app/app.routes.ts` to include these children under `AppShellComponent`:

```ts
{
  path: 'client',
  loadComponent: () => import('./features/client/client-home.page').then((m) => m.ClientHomePage),
},
{
  path: 'client/intake',
  loadComponent: () => import('./features/client/client-intake.page').then((m) => m.ClientIntakePage),
},
{
  path: 'client/plan',
  loadComponent: () => import('./features/client/client-plan.page').then((m) => m.ClientPlanPage),
},
{
  path: 'client/progress',
  loadComponent: () => import('./features/client/client-progress.page').then((m) => m.ClientProgressPage),
},
{
  path: 'client/messages',
  loadComponent: () => import('./features/client/client-messages.page').then((m) => m.ClientMessagesPage),
}
```

- [ ] **Step 4: Verify client build**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add web/src/app/features/client web/src/app/app.routes.ts
  git commit -m "feat(web): add client workflow pages"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 13: Deployment Configuration And Smoke Scripts

Agent: gpt-5.3-codex-spark / reasoning_effort=medium

**Files:**
- Create: `/Users/rasoul/rasoul/ot-assistant/web/netlify.toml`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/public/config.js`
- Create: `/Users/rasoul/rasoul/ot-assistant/web/scripts/write-runtime-config.mjs`
- Create: `/Users/rasoul/rasoul/ot-assistant/api/scripts/smoke.mjs`
- Create: `/Users/rasoul/rasoul/ot-assistant/docs/deployment.md`

- [ ] **Step 1: Add frontend runtime config**

Create `/Users/rasoul/rasoul/ot-assistant/web/public/config.js`:

```js
window.OT_ASSISTANT_CONFIG = {
  apiBaseUrl: 'http://localhost:8787/api/v1',
  clerkPublishableKey: '',
  environment: 'local',
};
```

Create `/Users/rasoul/rasoul/ot-assistant/web/scripts/write-runtime-config.mjs`:

```js
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const config = {
  apiBaseUrl: process.env.NG_APP_API_BASE_URL || 'http://localhost:8787/api/v1',
  clerkPublishableKey: process.env.NG_APP_CLERK_PUBLISHABLE_KEY || '',
  environment: process.env.NG_APP_ENV || 'local',
};

const target = resolve('public/config.js');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `window.OT_ASSISTANT_CONFIG = ${JSON.stringify(config, null, 2)};\n`);
console.log(`Wrote ${target}`);
```

Modify `/Users/rasoul/rasoul/ot-assistant/web/package.json` scripts:

```json
{
  "prebuild": "node scripts/write-runtime-config.mjs",
  "sync:config": "node scripts/write-runtime-config.mjs"
}
```

- [ ] **Step 2: Add Netlify config**

Create `/Users/rasoul/rasoul/ot-assistant/web/netlify.toml`:

```toml
[build]
  command = "pnpm build"
  publish = "dist/web/browser"

[build.environment]
  NG_APP_ENV = "dev"
  NG_APP_API_BASE_URL = "https://api-dev-otassistant.otconnect.ir/api/v1"
  NG_APP_CLERK_PUBLISHABLE_KEY = "pk_test_replace"

[context.production.environment]
  NG_APP_ENV = "production"
  NG_APP_API_BASE_URL = "https://api-otassistant.otconnect.ir/api/v1"
  NG_APP_CLERK_PUBLISHABLE_KEY = "pk_live_replace"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
```

- [ ] **Step 3: Add API smoke script**

Create `/Users/rasoul/rasoul/ot-assistant/api/scripts/smoke.mjs`:

```js
const baseUrl = process.env.API_BASE_URL || 'http://localhost:8787';

const health = await fetch(`${baseUrl}/api/v1/health`);
console.log(`health ${health.status}`);
if (health.status !== 200) {
  process.exit(1);
}
```

Modify `/Users/rasoul/rasoul/ot-assistant/api/package.json` scripts:

```json
{
  "smoke": "node scripts/smoke.mjs"
}
```

- [ ] **Step 4: Write deployment doc**

Create `/Users/rasoul/rasoul/ot-assistant/docs/deployment.md`:

```markdown
# Deployment

## Domains

- Production frontend: `otassistant.otconnect.ir`
- Dev frontend: `dev-otassistant.otconnect.ir`
- Production backoffice: `bo-otassistant.otconnect.ir`
- Dev backoffice: `bo-dev-otassistant.otconnect.ir`
- Production API: `api-otassistant.otconnect.ir`
- Dev API: `api-dev-otassistant.otconnect.ir`

## Worker Secrets

```sh
cd api
pnpm wrangler secret put CLERK_ISSUER --env dev
pnpm wrangler secret put CLERK_JWKS_URL --env dev
pnpm wrangler secret put OPENROUTER_API_KEY --env dev
pnpm wrangler secret list --env dev
```

## D1

```sh
cd api
pnpm db:migrate:dev
```

## Frontend

Netlify build command:

```sh
pnpm build
```

Netlify publish directory:

```text
dist/web/browser
```
```

- [ ] **Step 5: Verify config generation and smoke script syntax**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm sync:config
node -e "require('fs').readFileSync('public/config.js','utf8').includes('OT_ASSISTANT_CONFIG') || process.exit(1)"
cd ../api
node --check scripts/smoke.mjs
```

Expected: exits with code 0.

- [ ] **Step 6: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add web/netlify.toml web/public/config.js web/scripts api/scripts docs/deployment.md web/package.json api/package.json
  git commit -m "chore: add deployment config and smoke scripts"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

### Task 14: End-To-End MVP Verification

Agent: gpt-5.3-codex-spark / reasoning_effort=high

**Files:**
- Modify: `/Users/rasoul/rasoul/ot-assistant/docs/local-development.md`
- Create: `/Users/rasoul/rasoul/ot-assistant/docs/mvp-verification.md`

- [ ] **Step 1: Run API verification**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test
pnpm build
pnpm db:migrate:local
```

Expected: exits with code 0.

- [ ] **Step 2: Run frontend verification**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/web
pnpm test --watch=false
pnpm build
```

Expected: exits with code 0.

- [ ] **Step 3: Write MVP verification doc**

Create `/Users/rasoul/rasoul/ot-assistant/docs/mvp-verification.md`:

```markdown
# MVP Verification

## Automated Checks

```sh
cd api
pnpm test
pnpm build
pnpm db:migrate:local

cd ../web
pnpm test --watch=false
pnpm build
```

## Manual Smoke Path

1. Start the API with `cd api && pnpm dev`.
2. Start the frontend with `cd web && pnpm start`.
3. Open `http://localhost:4200`.
4. Confirm therapist dashboard renders.
5. Open clients page.
6. Start backoffice with `cd backoffice && python3 -m http.server 4300`.
7. Open `http://localhost:4300`.
8. Confirm the backoffice table renders.
9. Use API health check: `curl -i http://localhost:8787/api/v1/health`.
10. Confirm no AI key is present in frontend config.
```

- [ ] **Step 4: Verify no frontend AI secrets**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
rg -n "OPENROUTER|OPENROUTER_API_KEY|Bearer " web backoffice || true
```

Expected: no output containing an API key or bearer token. The string `Bearer` may appear only in API code.

- [ ] **Step 5: Commit or record changed files**

Run:

```bash
cd /Users/rasoul/rasoul/ot-assistant
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add docs/mvp-verification.md docs/local-development.md
  git commit -m "docs: add mvp verification checklist"
else
  echo "No git repo; commit skipped"
fi
```

Expected: commit succeeds in a git repo, otherwise prints `No git repo; commit skipped`.

## Final Verification

After all tasks complete, run:

```bash
cd /Users/rasoul/rasoul/ot-assistant/api
pnpm test
pnpm build
pnpm db:migrate:local

cd /Users/rasoul/rasoul/ot-assistant/web
pnpm test --watch=false
pnpm build

cd /Users/rasoul/rasoul/ot-assistant
rg -n "OPENROUTER_API_KEY|sk-or-|sk-proj-|Bearer [A-Za-z0-9._-]{20,}" web backoffice docs || true
```

Expected:

- API tests pass.
- API typecheck passes.
- D1 local migrations apply.
- Frontend tests pass.
- Frontend build passes.
- Secret scan finds no frontend/backoffice/docs secrets.

## Self-Review

- Spec coverage:
  - Therapist/client accounts and roles: Tasks 4, 9, 10.
  - Therapist dashboard, clients, plans, messages: Tasks 5, 7, 11.
  - Client intake, plan, progress, messages: Tasks 5, 6, 7, 12.
  - Backoffice role assignment and linking: Task 8.
  - AI generation and raw logs: Task 6.
  - Backend-only AI secrets: Tasks 6, 13, 14.
  - Deployment domains and env matrix: Task 13.
  - Testing and smoke checks: Tasks 2 through 14.
- Intentional MVP simplifications:
  - Clerk token verification initially has a local test header path and a 501 branch for non-local verification; production Clerk verification should be the first hardening task after MVP workflow completion.
  - Email invitation route records invitation status and payload; provider-backed email sending can be connected after workflow acceptance.
  - Backoffice is private-domain oriented and has no separate login.
- Marker scan:
  - No unresolved marker or unspecified file path remains in this plan.
- Type consistency:
  - Roles use `therapist`, `client`, `admin`.
  - Client path naming uses `clientId`.
  - AI generated activity uses `durationMinutes` in provider output and `duration_minutes` in D1 rows.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-19-ot-assistant-full-mvp.md`. Two execution options:

1. **Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration. Spark routing will be enforced with `model = "gpt-5.3-codex-spark"` and the task's listed `reasoning_effort`.
2. **Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints. Spark routing cannot be enforced for inline work.

Which approach?
