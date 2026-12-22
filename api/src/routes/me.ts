import express from 'express';
import { createExpressClerkAuth } from '../middleware/auth';
import type { Bindings, AppRole } from '../types/env';

export type MeBindings = Pick<
  Bindings,
  'DB' | 'APP_ENV' | 'BACKOFFICE_SECRET' | 'CLERK_JWKS_URL' | 'CLERK_ISSUER'
>;

export const getMeProfile = async (bindings: MeBindings, userId: string) => {
  const user = await bindings.DB.prepare('SELECT * FROM users WHERE clerk_user_id = ?')
    .bind(userId)
    .first();

  if (!user) {
    return { id: null, clerk_user_id: userId, role: 'none', name: null, email: null };
  }

  return user;
};

const linkClientByEmail = async (db: D1Database, clerkUserId: string, email: string) => {
  const clientProfile = await db.prepare('SELECT id FROM clients WHERE email = ? AND client_user_id IS NULL')
    .bind(email)
    .first<{ id: string }>();

  if (clientProfile) {
    await db.prepare('UPDATE clients SET client_user_id = ?, status = "active", updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(clerkUserId, clientProfile.id)
      .run();
  }
};

export const createMeRouter = (bindings: MeBindings): express.Router => {
  const router = express.Router();

  const auth = createExpressClerkAuth({
    DB: bindings.DB,
    APP_ENV: bindings.APP_ENV,
    BACKOFFICE_SECRET: bindings.BACKOFFICE_SECRET,
    CLERK_JWKS_URL: bindings.CLERK_JWKS_URL,
    CLERK_ISSUER: bindings.CLERK_ISSUER,
  });

  router.use(auth);

  router.get('/', async (req, res) => {
    const userId = req.auth!.userId;
    const user = await getMeProfile(bindings, userId);
    res.json(user);
  });

  router.post('/', async (req, res) => {
    const userId = req.auth!.userId;
    const body = req.body as { name?: string; email?: string };
    const { name, email } = body;

    let user = await bindings.DB.prepare('SELECT * FROM users WHERE clerk_user_id = ?')
      .bind(userId)
      .first();

    if (!user && email) {
      const existingUser = await bindings.DB.prepare('SELECT * FROM users WHERE email = ?')
        .bind(email)
        .first();

      if (existingUser) {
        const existingUserId = (existingUser as { id: string }).id;
        await bindings.DB.prepare('UPDATE users SET clerk_user_id = ?, name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .bind(userId, name, existingUserId)
          .run();

        user = await bindings.DB.prepare('SELECT * FROM users WHERE id = ?').bind(existingUserId).first();
        if (user && user.role === 'client' && user.email) {
          await linkClientByEmail(bindings.DB, userId, (user as { email: string }).email);
        }
        res.json(user);
        return;
      }
    }

    if (!user) {
      let initialRole: AppRole = 'none';
      if (email) {
        const existingClient = await bindings.DB.prepare('SELECT id FROM clients WHERE email = ?')
          .bind(email)
          .first<{ id: string }>();
        if (existingClient) {
          initialRole = 'client';
        }
      }

      const id = crypto.randomUUID();
      await bindings.DB.prepare('INSERT INTO users (id, clerk_user_id, role, name, email) VALUES (?, ?, ?, ?, ?)')
        .bind(id, userId, initialRole, name ?? null, email ?? null)
        .run();

      user = await bindings.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    } else {
      await bindings.DB.prepare('UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE clerk_user_id = ?')
        .bind(name ?? null, email ?? null, userId)
        .run();

      user = await bindings.DB.prepare('SELECT * FROM users WHERE clerk_user_id = ?').bind(userId).first();
    }

    if (user && user.role === 'client' && user.email) {
      await linkClientByEmail(bindings.DB, userId, (user as { email: string }).email);
    }

    res.json(user);
  });

  router.put('/role', async (req, res) => {
    const userId = req.auth!.userId;
    const body = req.body as { role?: string };
    const { role } = body;

    if (!role || !['therapist', 'client', 'none'].includes(role)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }

    const user = await bindings.DB.prepare('SELECT * FROM users WHERE clerk_user_id = ?')
      .bind(userId)
      .first<{ role: string; email: string | null }>();

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    await bindings.DB.prepare('UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE clerk_user_id = ?')
      .bind(role, userId)
      .run();

    if (role === 'client' && user.email) {
      await linkClientByEmail(bindings.DB, userId, user.email);
    }

    const updatedUser = await bindings.DB.prepare('SELECT * FROM users WHERE clerk_user_id = ?').bind(userId).first();
    res.json(updatedUser);
  });

  router.get('/intake', async (req, res) => {
    const userId = req.auth!.userId;
    const client = await bindings.DB.prepare('SELECT id FROM clients WHERE client_user_id = ?')
      .bind(userId)
      .first<{ id: string }>();

    if (!client) {
      res.status(404).json({ error: 'Client profile not found. Please ask your therapist to add you.' });
      return;
    }

    const intake = await bindings.DB.prepare('SELECT * FROM intakes WHERE client_id = ?')
      .bind(client.id)
      .first();

    res.json(intake || null);
  });

  router.put('/intake', async (req, res) => {
    const userId = req.auth!.userId;
    const client = await bindings.DB.prepare('SELECT id FROM clients WHERE client_user_id = ?')
      .bind(userId)
      .first<{ id: string }>();

    if (!client) {
      res.status(404).json({ error: 'Client profile not found. Please ask your therapist to add you.' });
      return;
    }

    const body = req.body as { goals?: unknown; challenges?: string | null };
    const { goals, challenges } = body;
    const goalsJson = JSON.stringify([goals]);

    const existing = await bindings.DB.prepare('SELECT id FROM intakes WHERE client_id = ?')
      .bind(client.id)
      .first();

    if (existing) {
      await bindings.DB.prepare('UPDATE intakes SET goals_json = ?, daily_challenges = ?, updated_at = CURRENT_TIMESTAMP WHERE client_id = ?')
        .bind(goalsJson, challenges || null, client.id)
        .run();
    } else {
      await bindings.DB.prepare('INSERT INTO intakes (id, client_id, goals_json, daily_challenges) VALUES (?, ?, ?, ?)')
        .bind(crypto.randomUUID(), client.id, goalsJson, challenges || null)
        .run();
    }

    const updated = await bindings.DB.prepare('SELECT * FROM intakes WHERE client_id = ?')
      .bind(client.id)
      .first();

    res.json(updated);
  });

  return router;
};

export const createMeExpressApp = (bindings: MeBindings): express.Express => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/me', createMeRouter(bindings));
  return app;
};
