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

export const createProgressRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  // POST /activities/:activityId/completions
  // Logs a new activity completion in the activity_completions table.
  router.post('/activities/:activityId/completions', async (req, res) => {
    const userId = req.auth!.userId;
    const role = req.auth!.role;
    const activityId = String(req.params.activityId);

    const body = (req.body || {}) as {
      effort?: string | null;
      note?: string | null;
      clientId?: string;
      client_id?: string;
    };

    const { effort, note } = body;
    let resolvedClientId = body.clientId || body.client_id;

    if (!resolvedClientId) {
      // Fetch client ID based on logged-in user
      const client = await bindings.DB.prepare(
        'SELECT id FROM clients WHERE client_user_id = ?',
      )
        .bind(userId)
        .first<{ id: string }>();

      if (!client) {
        res.status(404).json({
          error:
            'Client profile not found. If you are a therapist, please provide a clientId in the request body.',
        });
        return;
      }
      resolvedClientId = client.id;
    } else {
      const authorizedClient = await getClientWithOwnership(
        bindings,
        resolvedClientId,
        userId,
        role,
      );

      if (!authorizedClient) {
        res.status(404).json({ error: 'Client profile not found' });
        return;
      }

      if (!authorizedClient.isAuthorized) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
    }

    const completionId = crypto.randomUUID();

    await bindings.DB.prepare(
      'INSERT INTO activity_completions (id, activity_id, client_id, effort, note) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(
        completionId,
        activityId,
        resolvedClientId,
        effort !== undefined ? effort : null,
        note !== undefined ? note : null,
      )
      .run();

    const completion = await bindings.DB.prepare(
      'SELECT * FROM activity_completions WHERE id = ?',
    )
      .bind(completionId)
      .first();

    res.json(completion);
  });

  // GET /client/:clientId
  // Returns all activity completions for clientId sorted by completed_at DESC with activity title.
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

    const completions = await bindings.DB.prepare(
      `SELECT ac.*, pa.title AS activity_title
         FROM activity_completions ac
         LEFT JOIN plan_activities pa ON ac.activity_id = pa.id
         WHERE ac.client_id = ?
         ORDER BY ac.completed_at DESC`,
    )
      .bind(clientId)
      .all();

    res.json(completions.results || []);
  });

  return router;
};

export default createProgressRouter;

