# OT Assistant MVP Design

## Summary

`ot-assistant` is a standalone occupational therapy assistant application focused on getting the core product workflow and design system in place. The MVP includes therapist and client accounts, client intake, automatic activity plan generation, therapist workflow screens, progress tracking, and simple messaging.

This phase intentionally prioritizes boilerplate, app structure, UI consistency, and end-to-end workflow over strict clinical validation. Medical risk controls, therapist-configured clinical safety rules, contraindication logic, and formal approval policy will be handled in a later plan.

## Goals

- Create a new standalone folder named `ot-assistant`.
- Build a deployable full-stack app using a low-cost stack.
- Provide role-based therapist and client experiences.
- Keep AI provider calls backend-only.
- Establish a reusable healthcare-oriented design system.
- Keep validations lightweight and workflow-focused.

## Non-Goals

- No strict clinical validation engine in the MVP.
- No diagnosis, contraindication, or precaution rules engine.
- No formal regulatory workflow.
- No billing, subscriptions, or organization management.
- No deep analytics or outcome scoring.
- No production-grade messaging infrastructure beyond basic app messages.

## Architecture

The app will use:

- `web/`: Angular single-page app.
- `backoffice/`: very small private admin UI for assigning roles and linking users.
- `api/`: Cloudflare Worker API using Hono.
- Clerk: authentication and user identity.
- Cloudflare D1: persistence.
- OpenRouter or compatible provider: backend-only AI generation.
- Netlify or another static host: frontend deployment.

Required request flow:

```text
Browser -> Angular app -> Worker API -> AI provider -> Worker API -> Angular app
```

The frontend must never call AI providers directly or contain AI provider secrets.

## Folder Structure

```text
ot-assistant/
  web/
    src/
    public/
    scripts/
    netlify.toml
    package.json
  backoffice/
    index.html
    app.js
    styles.css
  api/
    src/
      db/
      middleware/
      modules/
      routes/
    tests/
    wrangler.toml
    package.json
  docs/
    deployment.md
    architecture.md
```

## User Roles

### Therapist

Therapists can:

- View dashboard metrics.
- Create and manage clients.
- View client intake answers.
- Generate or regenerate plans for clients.
- Edit generated plans.
- Send simple messages or comments.
- Review client progress check-ins.

### Client

Clients can:

- Complete a simple intake.
- Generate an OT-inspired activity plan.
- View daily activities.
- Mark activities complete.
- Submit short progress updates.
- Read therapist messages or comments.

### Backoffice Admin

The backoffice is a private-domain-only admin tool for MVP operations. It does not need its own login in this phase because access is controlled by private dev/prod domains.

Admins can:

- View Clerk-linked app users.
- Assign a user role: therapist, client, or admin.
- Link a client user to a therapist.
- Trigger or inspect email invitation status.

The first implementation should keep this UI as simple as possible: a vanilla HTML/JS table or a minimal Angular table is acceptable. Prefer the simpler option unless shared Angular components are already available.

## MVP Screens

### Shared

- Sign in / sign up with email and Google login.
- Role-aware app shell.
- Account/profile screen.
- Empty states and loading states.

### Therapist Screens

- Dashboard: client count, recent plans, unread updates, recent activity.
- Clients: searchable list with status, invitation state, and last activity.
- Client detail: profile, goals, intake, plans, progress, messages.
- Plan editor: title, goal, activities, frequency, notes.
- Messages: simple client conversation view.

### Client Screens

- Home: today plan, progress summary, latest therapist comment.
- Intake: goals, daily challenges, age range, available equipment, preferred session length, notes.
- Plan: activity cards with instructions and completion checkboxes.
- Progress: check-ins, mood/effort note, completed activity history.
- Messages: simple therapist conversation view.

## Design System

The UI should feel professional, calm, and workflow-oriented. It should avoid marketing-page layout as the first screen. After auth, users should land directly in the working app.

Design elements:

- Left navigation on desktop, bottom navigation or compact drawer on mobile.
- Role-aware navigation items.
- Dense but readable dashboard layout.
- Tables/lists for client and plan management.
- Cards only for repeated items such as activities, plans, messages, and client summaries.
- Forms with clear labels and lightweight required-field validation.
- Neutral base colors with accessible accent colors for status.
- Consistent buttons, inputs, badges, tabs, empty states, and page headers.

Primary UI components:

- App shell.
- Page header.
- Metric tile.
- Client list item/table row.
- Plan card.
- Activity card.
- Progress timeline item.
- Message panel.
- Empty state.
- Inline alert/disclaimer.

## Data Model

Initial D1 tables:

- `users`
  - `id`
  - `clerk_user_id`
  - `role`
  - `name`
  - `email`
  - `created_at`
  - `updated_at`
- `clients`
  - `id`
  - `therapist_user_id`
  - `client_user_id`
  - `display_name`
  - `status`
  - `notes`
  - `created_at`
  - `updated_at`
- `intakes`
  - `id`
  - `client_id`
  - `goals_json`
  - `daily_challenges`
  - `age_range`
  - `available_equipment`
  - `session_length_minutes`
  - `notes`
  - `created_at`
  - `updated_at`
- `plans`
  - `id`
  - `client_id`
  - `created_by_user_id`
  - `source`
  - `title`
  - `summary`
  - `status`
  - `created_at`
  - `updated_at`
- `plan_activities`
  - `id`
  - `plan_id`
  - `title`
  - `instructions`
  - `frequency`
  - `duration_minutes`
  - `sort_order`
- `activity_completions`
  - `id`
  - `activity_id`
  - `client_id`
  - `completed_at`
  - `effort`
  - `note`
- `messages`
  - `id`
  - `client_id`
  - `sender_user_id`
  - `body`
  - `created_at`
  - `read_at`
- `ai_generation_logs`
  - `id`
  - `plan_id`
  - `client_id`
  - `provider`
  - `model`
  - `request_json`
  - `response_json`
  - `status`
  - `error_message`
  - `created_at`

Use JSON only where it keeps the MVP moving, such as intake goals. Normalize later if reporting needs grow.

## API Routes

Public:

- `GET /health`
- `GET /api/v1/health`

Authenticated:

- `GET /api/v1/me`
- `PATCH /api/v1/me`
- `GET /api/v1/dashboard`
- `GET /api/v1/clients`
- `POST /api/v1/clients`
- `POST /api/v1/clients/:clientId/invitations`
- `GET /api/v1/clients/:clientId`
- `PATCH /api/v1/clients/:clientId`
- `GET /api/v1/clients/:clientId/intake`
- `PUT /api/v1/clients/:clientId/intake`
- `GET /api/v1/clients/:clientId/plans`
- `POST /api/v1/clients/:clientId/plans/generate`
- `PATCH /api/v1/plans/:planId`
- `POST /api/v1/activities/:activityId/completions`
- `GET /api/v1/clients/:clientId/messages`
- `POST /api/v1/clients/:clientId/messages`

Backoffice:

- `GET /api/v1/backoffice/users`
- `PATCH /api/v1/backoffice/users/:userId/role`
- `PATCH /api/v1/backoffice/clients/:clientId/therapist`
- `POST /api/v1/backoffice/invitations`

Role checks should be simple but present:

- Therapists can access clients assigned to them.
- Clients can access their own intake, plans, completions, and messages.
- Backoffice routes are intended for private-domain access in MVP and should still avoid exposing secrets or privileged raw provider data.

## AI Plan Generation

Plan generation accepts:

- Client profile summary.
- Intake answers.
- Goals.
- Available equipment.
- Preferred duration.
- Optional therapist notes.

The Worker sends this context to the AI provider and asks for structured JSON:

```json
{
  "title": "Daily Activity Plan",
  "summary": "Short plain-language summary",
  "activities": [
    {
      "title": "Activity title",
      "instructions": "Simple instructions",
      "frequency": "Daily",
      "durationMinutes": 10
    }
  ]
}
```

The API validates only the basic response shape for MVP. If generation fails, return a stable app error and let the user retry.

Primary model order for MVP:

1. `openrouter/owl-alpha`
2. `nvidia/nemotron-3-ultra-550b-a55b:free`
3. `openai/gpt-oss-120b:free`

Use `openrouter/owl-alpha` as the first default because it is already an OpenRouter-native free option and keeps setup simple. Configure the other two as fallbacks so the Worker can retry with another free model when the primary is unavailable or returns an unusable response.

For MVP debugging and traceability, the API should store raw AI generation request and response payloads in `ai_generation_logs`. These logs are temporary implementation diagnostics. They should be easy to query while building the MVP and easy to remove, redact, or disable before public production release.

The logs must not store backend secrets, authorization headers, Clerk tokens, or AI provider API keys.

## Safety Copy

The app should include short copy such as:

```text
This app provides general activity support and workflow assistance. It is not medical advice. Stop any activity that causes pain, dizziness, numbness, severe fatigue, or worsening symptoms.
```

This copy should appear in the intake flow, generated plan view, and client dashboard.

## Environment Matrix

| Surface | Local | Dev Deploy | Production |
| --- | --- | --- | --- |
| Frontend origin | `http://localhost:4200` | `https://dev-otassistant.otconnect.ir` | `https://otassistant.otconnect.ir` |
| Backoffice origin | `http://localhost:4300` | `https://bo-dev-otassistant.otconnect.ir` | `https://bo-otassistant.otconnect.ir` |
| API base URL | `http://localhost:8787/api/v1` | `https://api-dev-otassistant.otconnect.ir/api/v1` | `https://api-otassistant.otconnect.ir/api/v1` |
| Clerk key | `pk_test_*` | `pk_test_*` | `pk_live_*` |
| D1 database | `ot_assistant_local` | `ot_assistant_dev` | `ot_assistant_prod` |
| AI key | local backend secret | dev Worker secret | production Worker secret |

If the API domain naming needs to align with Cloudflare route constraints later, keep the frontend domains fixed and adjust only the API host.

## Configuration Rules

Frontend public config may contain:

- App environment.
- Public API base URL.
- Clerk publishable key.

Backend secrets only:

- Clerk issuer/JWKS values if used as secrets.
- AI provider API key.
- Any private integration keys.

Worker vars:

- `APP_ENV`
- `CORS_ORIGIN`
- `AI_BASE_URL`
- `AI_MODEL_PRIMARY`
- `AI_MODEL_FALLBACKS`
- `AI_TIMEOUT_MS`
- `AI_MAX_RETRIES`

Domain decisions:

- Production frontend: `otassistant.otconnect.ir`.
- Dev frontend: `dev-otassistant.otconnect.ir`.
- Production backoffice: `bo-otassistant.otconnect.ir`.
- Dev backoffice: `bo-dev-otassistant.otconnect.ir`.

Auth decisions:

- Support email login.
- Support Google login.
- Assign therapist/client roles through the app API and backoffice, not manually through direct database edits.

Invitation decision:

- Client invitations should be email-based in the MVP.

## Testing Strategy

Frontend:

- Role-aware navigation renders correct links.
- Therapist dashboard loads clients and plan summaries.
- Client intake submits.
- Plan view renders activities.
- Progress completion updates UI.

Backend:

- Health route.
- Auth middleware allows valid test context in local tests.
- Role checks for therapist/client access.
- CRUD route contracts.
- Backoffice role assignment and client-therapist linking route contracts.
- Email invitation route contract.
- Plan generation route handles success and provider failure.
- Plan generation stores raw AI request/response logs without secrets.
- D1 persistence for intake, plans, activities, completions, and messages.

End-to-end smoke:

- Sign in as therapist.
- Create client.
- Send email invitation.
- Sign in as client.
- Complete intake.
- Generate plan.
- Mark activity complete.
- Therapist sees progress.
- Use backoffice to assign or correct a role.

## Bootstrap Handoff

After the spec is accepted, implementation should create the new folder and scaffold:

```sh
mkdir ot-assistant
```

Then create:

- Angular app in `ot-assistant/web`.
- Worker API in `ot-assistant/api`.
- D1 migrations in `ot-assistant/api/src/db/migrations`.
- Deployment docs in `ot-assistant/docs`.

Minimum local commands should include:

```sh
cd ot-assistant/api
pnpm install
pnpm wrangler d1 migrations apply ot_assistant_local --local
pnpm dev

cd ../web
pnpm install
pnpm dev
```

Remote deployment commands should be finalized after Cloudflare, Clerk, Netlify, and AI provider settings are created.
