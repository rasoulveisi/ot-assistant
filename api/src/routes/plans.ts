import express from 'express';
import { requireRole } from '../middleware/auth';
import type { Bindings, AppRole } from '../types/env';

function isAuthorizedClientAccess(
  row: { therapist_user_id: string | null; client_user_id: string | null } | null,
  userId: string,
  role: AppRole,
) {
  if (!row) return false;
  return (
    role === 'admin' ||
    (role === 'therapist' && row.therapist_user_id === userId) ||
    (role === 'client' && row.client_user_id === userId)
  );
}

async function getClientOwnership(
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

  return {
    ...client,
    isAuthorized: isAuthorizedClientAccess(client, userId, role),
  };
}

async function getPlanWithOwnership(
  bindings: Bindings,
  planId: string,
  userId: string,
  role: AppRole,
) {
  const row = (await bindings.DB.prepare(
    `SELECT p.id AS plan_id, p.client_id, c.therapist_user_id
       FROM plans p
       LEFT JOIN clients c ON p.client_id = c.id
       WHERE p.id = ?`,
  )
    .bind(planId)
    .first()) as { plan_id: string; client_id: string; therapist_user_id: string | null } | null;

  if (!row) {
    return null;
  }

  return {
    ...row,
    isAuthorized: role === 'admin' || (role === 'therapist' && row.therapist_user_id === userId),
  };
}

async function getPlanStatistics(bindings: Bindings, planId: string, clientId: string) {
  const totalRow = (await bindings.DB.prepare(
    'SELECT COUNT(*) AS total_activities FROM plan_activities WHERE plan_id = ?',
  )
    .bind(planId)
    .first()) as { total_activities: number } | null;

  const completionRow = (await bindings.DB.prepare(
    `SELECT COUNT(*) AS completion_count
     FROM activity_completions
     WHERE client_id = ?
       AND activity_id IN (SELECT id FROM plan_activities WHERE plan_id = ?)`,
  )
    .bind(clientId, planId)
    .first()) as { completion_count: number } | null;

  const weeklyRow = (await bindings.DB.prepare(
    `SELECT COUNT(DISTINCT activity_id) AS weekly_completed_activities
     FROM activity_completions
     WHERE client_id = ?
       AND completed_at >= datetime('now', '-7 days')
       AND activity_id IN (SELECT id FROM plan_activities WHERE plan_id = ?)`,
  )
    .bind(clientId, planId)
    .first()) as { weekly_completed_activities: number } | null;

  const totalActivities = totalRow?.total_activities || 0;
  const completionCount = completionRow?.completion_count || 0;
  const weeklyCompletedActivities = weeklyRow?.weekly_completed_activities || 0;

  return {
    total_activities: Number(totalActivities),
    completion_count: Number(completionCount),
    weekly_completed_activities: Number(weeklyCompletedActivities),
    weekly_completion_rate:
      Number(totalActivities) > 0
        ? Math.round((Number(weeklyCompletedActivities) / Number(totalActivities)) * 100)
        : 0,
  };
}

export const createPlansRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  // GET /me (for clients) - Must be defined before other general GET endpoints
  router.get('/me', async (req, res) => {
    const userId = req.auth!.userId;

    const client = await bindings.DB.prepare(
      'SELECT id FROM clients WHERE client_user_id = ?',
    )
      .bind(userId)
      .first<{ id: string }>();

    if (!client) {
      res
        .status(404)
        .json({ error: 'Client profile not found. Please ask your therapist to add you.' });
      return;
    }

    const plan = await bindings.DB.prepare(
      'SELECT * FROM plans WHERE client_id = ? AND status = ?',
    )
      .bind(client.id, 'active')
      .first();

    if (!plan) {
      res.json(null);
      return;
    }

    const activities = await bindings.DB.prepare(
      'SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC',
    )
      .bind((plan as { id: string }).id)
      .all();

    const statistics = await getPlanStatistics(bindings, (plan as { id: string }).id, client.id);

    res.json({
      ...plan,
      activities: activities.results || [],
      statistics,
    });
  });

  // GET /client/:clientId (for therapists/admins/clients)
  router.get('/client/:clientId', requireRole(['therapist', 'admin', 'client']), async (req, res) => {
    const clientId = String(req.params.clientId);
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    const client = await getClientOwnership(bindings, clientId, userId, role);

    if (!client) {
      res.status(404).json({ error: 'Client profile not found' });
      return;
    }

    if (!client.isAuthorized) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const plan = await bindings.DB.prepare(
      'SELECT * FROM plans WHERE client_id = ? AND status = ?',
    )
      .bind(clientId, 'active')
      .first();

    if (!plan) {
      res.json(null);
      return;
    }

    const activities = await bindings.DB.prepare(
      'SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC',
    )
      .bind((plan as { id: string }).id)
      .all();

    const statistics = await getPlanStatistics(bindings, (plan as { id: string }).id, clientId);

    res.json({
      ...plan,
      activities: activities.results || [],
      statistics,
    });
  });

  // POST / (for therapists/admins)
  router.post('/', requireRole(['therapist', 'admin']), async (req, res) => {
    const therapistId = req.auth!.userId;
    const role = req.auth!.role;
    const body = req.body as {
      client_id?: string;
      title?: string;
      summary?: string;
      source?: string;
      activities?: any[];
      weekly_goals?: any;
    };
    const { client_id, title, summary, source, activities, weekly_goals } = body;

    if (!client_id || !title) {
      res.status(400).json({ error: 'Missing client_id or title' });
      return;
    }

    // 1. Verify client exists
    const client = await bindings.DB.prepare('SELECT therapist_user_id FROM clients WHERE id = ?')
      .bind(client_id)
      .first<{ therapist_user_id: string | null }>();
    if (!client) {
      res.status(404).json({ error: 'Client not found' });
      return;
    }

    if (role === 'therapist' && client.therapist_user_id !== therapistId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const planId = crypto.randomUUID();
    const statements = [];

    // 2. Archive existing active plans
    statements.push(
      bindings.DB.prepare(
        "UPDATE plans SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE client_id = ? AND status = 'active'",
      ).bind(client_id),
    );

    // 3. Insert new plan
    statements.push(
      bindings.DB.prepare(
        'INSERT INTO plans (id, client_id, created_by_user_id, source, title, summary, status, weekly_goals_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(
        planId,
        client_id,
        therapistId,
        source || 'ai',
        title,
        summary || null,
        'active',
        weekly_goals ? JSON.stringify(weekly_goals) : null,
      ),
    );

    // 4. Insert activities
    if (Array.isArray(activities)) {
      activities.forEach((act: any, idx: number) => {
        const actId = crypto.randomUUID();
        const actTitle = act.title;
        const instructions = act.instructions;
        const frequency = act.frequency || 'Daily';
        const duration_minutes =
          act.duration_minutes !== undefined
            ? act.duration_minutes
            : act.durationMinutes !== undefined
              ? act.durationMinutes
              : 0;
        const sort_order =
          act.sort_order !== undefined
            ? act.sort_order
            : act.sortOrder !== undefined
              ? act.sortOrder
              : idx;

        statements.push(
          bindings.DB.prepare(
            'INSERT INTO plan_activities (id, plan_id, title, instructions, frequency, duration_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ).bind(actId, planId, actTitle, instructions, frequency, duration_minutes, sort_order),
        );
      });
    }

    await bindings.DB.batch(statements);

    // 5. Fetch and return saved plan
    const plan = await bindings.DB.prepare('SELECT * FROM plans WHERE id = ?').bind(planId).first();
    const dbActivities = await bindings.DB.prepare(
      'SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC',
    )
      .bind(planId)
      .all();

    res.json({
      ...plan,
      activities: dbActivities.results || [],
    });
  });

  // PUT /:id (for therapists/admins)
  router.put('/:id', requireRole(['therapist', 'admin']), async (req, res) => {
    const planId = String(req.params.id);
    const userId = req.auth!.userId;
    const role = req.auth!.role;
    const body = req.body as {
      title?: string;
      summary?: string;
      activities?: any[];
      weekly_goals?: any;
    };
    const { title, summary, activities, weekly_goals } = body;

    if (!title) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }

    // Verify plan belongs to the requesting user
    const plan = await getPlanWithOwnership(bindings, planId, userId, role);
    if (!plan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    if (!plan.isAuthorized) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const statements = [];

    // 1. Update plan title and summary
    statements.push(
      bindings.DB.prepare(
        'UPDATE plans SET title = ?, summary = ?, weekly_goals_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ).bind(title, summary || null, weekly_goals ? JSON.stringify(weekly_goals) : null, planId),
    );

    // 2. Identify deleted activities to clean up completions
    const currentActivities = await bindings.DB.prepare(
      'SELECT id FROM plan_activities WHERE plan_id = ?',
    )
      .bind(planId)
      .all<{ id: string }>();

    const currentIds = (currentActivities.results || []).map((r) => r.id);
    const newIds = (activities || []).map((act: any) => act.id).filter(Boolean);
    const deletedIds = currentIds.filter((id) => !newIds.includes(id));

    if (deletedIds.length > 0) {
      deletedIds.forEach((id) => {
        statements.push(
          bindings.DB.prepare('DELETE FROM activity_completions WHERE activity_id = ?').bind(id),
        );
      });
    }

    // 3. Delete all plan activities (we will recreate the kept ones and the new ones)
    statements.push(
      bindings.DB.prepare('DELETE FROM plan_activities WHERE plan_id = ?').bind(planId),
    );

    // 4. Insert activities
    if (Array.isArray(activities)) {
      activities.forEach((act: any, idx: number) => {
        const actId = act.id || crypto.randomUUID();
        const actTitle = act.title;
        const instructions = act.instructions;
        const frequency = act.frequency || 'Daily';
        const duration_minutes =
          act.duration_minutes !== undefined
            ? act.duration_minutes
            : act.durationMinutes !== undefined
              ? act.durationMinutes
              : 0;
        const sort_order =
          act.sort_order !== undefined
            ? act.sort_order
            : act.sortOrder !== undefined
              ? act.sortOrder
              : idx;

        statements.push(
          bindings.DB.prepare(
            'INSERT INTO plan_activities (id, plan_id, title, instructions, frequency, duration_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ).bind(actId, planId, actTitle, instructions, frequency, duration_minutes, sort_order),
        );
      });
    }

    await bindings.DB.batch(statements);

    // Fetch and return saved plan
    const updatedPlan = await bindings.DB.prepare('SELECT * FROM plans WHERE id = ?')
      .bind(planId)
      .first();
    const dbActivities = await bindings.DB.prepare(
      'SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC',
    )
      .bind(planId)
      .all();

    res.json({
      ...updatedPlan,
      activities: dbActivities.results || [],
    });
  });

  // DELETE /:id (for therapists/admins)
  router.delete('/:id', requireRole(['therapist', 'admin']), async (req, res) => {
    const planId = String(req.params.id);
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    // Verify plan belongs to the requesting user
    const plan = await getPlanWithOwnership(bindings, planId, userId, role);
    if (!plan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    if (!plan.isAuthorized) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const statements = [
      bindings.DB.prepare(
        'DELETE FROM activity_completions WHERE activity_id IN (SELECT id FROM plan_activities WHERE plan_id = ?)',
      ).bind(planId),
      bindings.DB.prepare('DELETE FROM plan_activities WHERE plan_id = ?').bind(planId),
      bindings.DB.prepare('DELETE FROM plans WHERE id = ?').bind(planId),
    ];

    await bindings.DB.batch(statements);

    res.json({ success: true });
  });

  return router;
};

export default createPlansRouter;

