import express from 'express';
import { requireRole } from '../middleware/auth';
import { generateAIPlan } from '../services/openrouter';
import type { Bindings } from '../types/env';

export const createAiRouter = (bindings: Bindings): express.Router => {
  const router = express.Router();

  // Only therapists and admins can generate plans
  router.use(requireRole(['therapist', 'admin']));

  router.post('/generate', async (req, res) => {
    const body = req.body as {
      client_id?: string;
      therapist_notes?: string;
      age_range?: string;
      available_equipment?: string;
      session_length_minutes?: number | string;
    };
    const { client_id, therapist_notes, age_range, available_equipment, session_length_minutes } = body;
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    if (!client_id) {
      res.status(400).json({ error: 'Missing client_id' });
      return;
    }

    const resolvedAgeRange = typeof age_range === 'string' && age_range.trim().length > 0
      ? age_range.trim()
      : null;
    const resolvedEquipment = typeof available_equipment === 'string' && available_equipment.trim().length > 0
      ? available_equipment.trim()
      : null;
    const resolvedSessionMinutes = (() => {
      const parsed = Number(session_length_minutes);
      return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
    })();

    // 1. Fetch client, intake, and goals context
    const client = await bindings.DB.prepare('SELECT therapist_user_id, notes FROM clients WHERE id = ?')
      .bind(client_id)
      .first<{ therapist_user_id: string | null; notes: string | null }>();

    if (!client) {
      res.status(404).json({ error: 'Client not found' });
      return;
    }

    if (role === 'therapist' && client.therapist_user_id !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const intake = await bindings.DB.prepare('SELECT * FROM intakes WHERE client_id = ?').bind(client_id).first<{
      goals_json?: string;
      daily_challenges?: string | null;
      age_range?: string | null;
      available_equipment?: string | null;
      session_length_minutes?: number | null;
    }>();

    // 2. Build prompt context
    const requestJson = JSON.stringify({
      clientProfile: client.notes,
      intakeAnswers: {
        goals: intake?.goals_json || 'not specified',
        challenges: intake?.daily_challenges || 'not specified',
        age: resolvedAgeRange || intake?.age_range || 'not specified',
        equipment: resolvedEquipment || intake?.available_equipment || 'not specified',
        duration: resolvedSessionMinutes || intake?.session_length_minutes || 10
      },
      therapistNotes: therapist_notes
    });

    // 3. Call OpenRouter
    try {
      const aiResult = await generateAIPlan(bindings, requestJson);
      const data = aiResult.data as any;
      const parsedData = JSON.parse(data.choices[0].message.content);

      // 4. Log the generation
      await bindings.DB.prepare('INSERT INTO ai_generation_logs (id, client_id, provider, model, request_json, response_json, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), client_id, 'openrouter', aiResult.model, requestJson, JSON.stringify(parsedData), 'success')
        .run();

      // Return parsed plan for preview
      res.json(parsedData);
    } catch (error: any) {
      await bindings.DB.prepare('INSERT INTO ai_generation_logs (id, client_id, provider, model, request_json, status, error_message) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), client_id, 'openrouter', 'unknown', requestJson, 'error', error.message)
        .run();

      res.status(500).json({ error: 'Failed to generate plan' });
    }
  });

  return router;
};

export default createAiRouter;

