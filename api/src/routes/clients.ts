import express from 'express';
import { requireRole } from '../middleware/auth';
import type { Bindings } from '../types/env';

export const createClientsRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  // Simple therapist and admin CRUD for clients
  router.use(requireRole(['therapist', 'admin']));

  router.get('/', async (req, res) => {
    const therapistId = req.auth!.userId;

    const clients = await bindings.DB.prepare(
      `SELECT c.*, 
              COALESCE((
                SELECT COUNT(*)
                FROM messages m
                WHERE m.client_id = c.id
                  AND m.sender_user_id != c.therapist_user_id
                  AND m.read_at IS NULL
              ), 0) AS unread_message_count,
              (
                SELECT MAX(activity_time)
                FROM (
                  SELECT completed_at AS activity_time FROM activity_completions WHERE client_id = c.id
                  UNION ALL
                  SELECT created_at AS activity_time FROM messages WHERE client_id = c.id
                )
              ) AS last_active_at
         FROM clients c
         WHERE c.therapist_user_id = ?`
    )
      .bind(therapistId)
      .all();

    const normalized = [];
    for (const client of clients.results || []) {
      const plan = await bindings.DB.prepare(
        "SELECT id FROM plans WHERE client_id = ? AND status = 'active'"
      )
        .bind(client.id)
        .first<{ id: string }>();

      let weeklyRate = 0;
      if (plan) {
        const activitiesCountRow = await bindings.DB.prepare(
          'SELECT COUNT(*) as count FROM plan_activities WHERE plan_id = ?'
        )
          .bind(plan.id)
          .first<{ count: number }>();
        const totalActs = activitiesCountRow?.count || 0;

        if (totalActs > 0) {
          const completedRow = await bindings.DB.prepare(
            `SELECT COUNT(DISTINCT activity_id) as count 
             FROM activity_completions 
             WHERE client_id = ? 
               AND completed_at >= datetime('now', '-7 days')
               AND activity_id IN (SELECT id FROM plan_activities WHERE plan_id = ?)`
          )
            .bind(client.id, plan.id)
            .first<{ count: number }>();

          const completedActs = completedRow?.count || 0;
          weeklyRate = Math.round((completedActs / totalActs) * 100);
        }
      }

      normalized.push({
        ...client,
        unread_message_count: Number(client.unread_message_count || 0),
        last_active_at: client.last_active_at || null,
        weekly_completion_rate: weeklyRate,
      });
    }

    res.json(normalized);
  });

  router.post('/', async (req, res) => {
    const therapistId = req.auth!.userId;
    const body = req.body as { display_name?: string; email?: string; notes?: string };
    const { display_name, email, notes } = body;

    if (!display_name) {
      res.status(400).json({ error: 'display_name is required' });
      return;
    }

    const id = crypto.randomUUID();
    await bindings.DB.prepare(
      'INSERT INTO clients (id, therapist_user_id, display_name, status, notes, email) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(id, therapistId, display_name, 'active', notes || null, email || null)
      .run();

    const client = await bindings.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
    res.json(client);
  });

  router.get('/:id', async (req, res) => {
    const therapistId = req.auth!.userId;
    const clientId = String(req.params.id);

    const client = await bindings.DB.prepare(
      'SELECT * FROM clients WHERE id = ? AND therapist_user_id = ?'
    )
      .bind(clientId, therapistId)
      .first();

    if (!client) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(client);
  });

  router.get('/:id/intake', async (req, res) => {
    const therapistId = req.auth!.userId;
    const clientId = String(req.params.id);

    const client = await bindings.DB.prepare(
      'SELECT * FROM clients WHERE id = ? AND therapist_user_id = ?'
    )
      .bind(clientId, therapistId)
      .first();

    if (!client) {
      res.status(404).json({ error: 'Client not found' });
      return;
    }

    const intake = await bindings.DB.prepare('SELECT * FROM intakes WHERE client_id = ?')
      .bind(clientId)
      .first();
    res.json(intake || null);
  });

  router.put('/:id', async (req, res) => {
    const therapistId = req.auth!.userId;
    const clientId = String(req.params.id);
    const body = req.body as { display_name?: string; email?: string; notes?: string };
    const { display_name, email, notes } = body;

    const client = await bindings.DB.prepare(
      'SELECT id FROM clients WHERE id = ? AND therapist_user_id = ?'
    )
      .bind(clientId, therapistId)
      .first();

    if (!client) {
      res.status(404).json({ error: 'Client not found' });
      return;
    }

    await bindings.DB.prepare(
      'UPDATE clients SET display_name = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND therapist_user_id = ?'
    )
      .bind(display_name, email || null, notes || null, clientId, therapistId)
      .run();

    const updatedClient = await bindings.DB.prepare('SELECT * FROM clients WHERE id = ?')
      .bind(clientId)
      .first();
    res.json(updatedClient);
  });

  router.delete('/:id', async (req, res) => {
    const therapistId = req.auth!.userId;
    const clientId = String(req.params.id);

    const client = await bindings.DB.prepare(
      'SELECT id FROM clients WHERE id = ? AND therapist_user_id = ?'
    )
      .bind(clientId, therapistId)
      .first();

    if (!client) {
      res.status(404).json({ error: 'Client not found' });
      return;
    }

    const statements = [
      bindings.DB.prepare('DELETE FROM activity_completions WHERE client_id = ?').bind(clientId),
      bindings.DB.prepare('DELETE FROM messages WHERE client_id = ?').bind(clientId),
      bindings.DB.prepare(
        'DELETE FROM plan_activities WHERE plan_id IN (SELECT id FROM plans WHERE client_id = ?)'
      ).bind(clientId),
      bindings.DB.prepare('DELETE FROM plans WHERE client_id = ?').bind(clientId),
      bindings.DB.prepare('DELETE FROM intakes WHERE client_id = ?').bind(clientId),
      bindings.DB.prepare('DELETE FROM ai_generation_logs WHERE client_id = ?').bind(clientId),
      bindings.DB.prepare('DELETE FROM clients WHERE id = ? AND therapist_user_id = ?').bind(
        clientId,
        therapistId,
      ),
    ];

    await bindings.DB.batch(statements);

    res.json({ success: true });
  });

  return router;
};

export default createClientsRouter;

