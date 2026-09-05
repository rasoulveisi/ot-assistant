import express from 'express';
import { requireRole } from '../middleware/auth';
import type { Bindings, AppRole } from '../types/env';

export const createBackofficeRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  // Only admin can access backoffice routes
  router.use(requireRole(['admin']));

  router.get('/users', async (_req, res) => {
    const users = await bindings.DB.prepare('SELECT id, clerk_user_id, email, role FROM users').all();
    res.json(users.results || []);
  });

  router.patch('/users/:id/role', async (req, res) => {
    const id = String(req.params.id);
    const body = req.body as { role?: string };
    const { role } = body;

    if (!role || !['therapist', 'client', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Invalid role' });
      return;
    }

    await bindings.DB.prepare('UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(role as AppRole, id)
      .run();

    res.json({ success: true });
  });

  return router;
};

export default createBackofficeRouter;

