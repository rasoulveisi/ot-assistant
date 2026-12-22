import express from 'express';
import type { Bindings, AppRole } from '../types/env';

async function getClientWithOwnership(
  bindings: Bindings,
  clientId: string,
  userId: string,
  role: AppRole,
) {
  const client = (await bindings.DB.prepare(
    'SELECT therapist_user_id, client_user_id FROM clients WHERE id = ?',
  )
    .bind(clientId)
    .first()) as { therapist_user_id: string | null; client_user_id: string | null } | null;

  if (!client) {
    return null;
  }

  const isAuthorized =
    role === 'admin' ||
    (role === 'therapist' && client.therapist_user_id === userId) ||
    (role === 'client' && client.client_user_id === userId);

  if (!isAuthorized) {
    return { ...client, isAuthorized: false };
  }

  return { ...client, isAuthorized: true };
}

export const createMessagesRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  router.get('/client/:clientId', async (req, res) => {
    const clientId = String(req.params.clientId);
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    const authorizedClient = await getClientWithOwnership(bindings, clientId, userId, role);

    if (!authorizedClient) {
      res.status(404).json({ error: 'Client profile not found' });
      return;
    }

    if (!authorizedClient.isAuthorized) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    await bindings.DB.prepare(
      'UPDATE messages SET read_at = CURRENT_TIMESTAMP WHERE client_id = ? AND sender_user_id != ? AND read_at IS NULL',
    )
      .bind(clientId, userId)
      .run();

    const messages = await bindings.DB.prepare(
      'SELECT * FROM messages WHERE client_id = ? ORDER BY created_at ASC',
    )
      .bind(clientId)
      .all();

    res.json(messages.results || []);
  });

  router.post('/client/:clientId', async (req, res) => {
    const clientId = String(req.params.clientId);
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    const authorizedClient = await getClientWithOwnership(bindings, clientId, userId, role);

    if (!authorizedClient) {
      res.status(404).json({ error: 'Client profile not found' });
      return;
    }

    if (!authorizedClient.isAuthorized) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const body = (req.body || {}) as { body?: string; text?: string };
    const messageBody = body.body || body.text;

    if (!messageBody || typeof messageBody !== 'string' || messageBody.trim() === '') {
      res.status(400).json({ error: 'Message body is required' });
      return;
    }

    const id = crypto.randomUUID();
    await bindings.DB.prepare(
      'INSERT INTO messages (id, client_id, sender_user_id, body) VALUES (?, ?, ?, ?)',
    )
      .bind(id, clientId, userId, messageBody.trim())
      .run();

    const message = await bindings.DB.prepare('SELECT * FROM messages WHERE id = ?')
      .bind(id)
      .first();

    res.json(message);
  });

  return router;
};

export default createMessagesRouter;

