# OT Assistant Workspace Agent Customizations (AGENTS.md)

This workspace configuration file defines the rules, coding style guidelines, and verification paths that agentic assistants (such as Antigravity) must follow when modifying or extending the **OT Assistant** project.

---

## 🛠️ Tech Stack & Conventions
- **Backend (`api/`)**: Built using Hono, running as a Cloudflare Worker. Do not import Node.js-specific modules (e.g., `fs`, `path`) unless they are supported by Cloudflare Workers.
- **Frontend (`web/`)**: Built with Angular 21+ and PrimeNG.
- **Database**: D1 SQLite DB.
- **State & Routing**: Angular routing is defined in `web/src/app/app.routes.ts`. Always respect the route structure and role-based guards (`guards/auth.guard.ts`).

---

## 📋 Behavioral Guidelines & Rules

1. **Preserve Existing Comments & Docs**: Do not remove, clean, or truncate developer comments, docstrings, or markdown files unless explicitly requested.
2. **Environment Synchronization**: Before building or starting the frontend web server, always run `pnpm sync:config` inside the `web/` folder. This generates `web/public/config.js` containing public configuration.
3. **No Secrets in Source Control**: Never hardcode API keys, secrets, or tokens. Ensure private keys are fetched via Hono's environment bindings `c.env.OPENROUTER_API_KEY`, etc.
4. **Clean Builds & Compilation**: Keep TypeScript strict mode enabled. Always check code compilation before completing tasks.
   - For backend: Run `pnpm build` in `api/` (which runs `tsc --noEmit`).
   - For frontend: Run `pnpm build` or `pnpm test --watch=false` in `web/`.
5. **Clinical Safety Disclaimer**: Whenever modifying the client intake form, the generated plans list, or the therapist plan generation UI, verify that the following safety warning is present and readable:
   > **Clinical Safety Notice**: This application provides general activity support and workflow assistance. It is not medical advice. Stop any activity that causes pain, dizziness, numbness, severe fatigue, or worsening symptoms.

---

## 🩺 Diagnostic and Testing Workflows
When troubleshooting code errors:
- Review logs in wrangler using `pnpm dev`.
- Run frontend unit tests using Vitest in the web directory: `pnpm test --watch=false`.
- Check OpenAPI schemas in `api/src/openapi.ts` to ensure route contracts match route implementations.

For full architectural, onboarding, and directory setup instructions, refer to:
- [**`README.md`**](file:///Users/rasoul/rasoul/ot-assistant/README.md) - For the quick start guide and database structure.
- [**`agent.md`**](file:///Users/rasoul/rasoul/ot-assistant/agent.md) - For LLM developer context and constraints.
