import assert from 'node:assert/strict';
import test from 'node:test';
import { createExpressApp } from '../app';
import type { Bindings } from '../types/env';

// Helper to mock D1Database queries
const createMockDb = (customHandlers: Record<string, any> = {}) => {
  const createStatement = (query: string, boundArgs: any[] = []) => {
    const execute = {
      first: async <T = any>() => {
        for (const [pattern, handler] of Object.entries(customHandlers)) {
          if (query.includes(pattern)) {
            return typeof handler === 'function' ? handler(boundArgs, 'first') : handler;
          }
        }
        return null as T;
      },
      all: async <T = any>() => {
        for (const [pattern, handler] of Object.entries(customHandlers)) {
          if (query.includes(pattern)) {
            const res = typeof handler === 'function' ? handler(boundArgs, 'all') : handler;
            return { results: Array.isArray(res) ? res : [res] };
          }
        }
        return { results: [] };
      },
      run: async () => {
        for (const [pattern, handler] of Object.entries(customHandlers)) {
          if (query.includes(pattern)) {
            if (typeof handler === 'function') handler(boundArgs, 'run');
          }
        }
        return { success: true };
      },
    };

    return {
      ...execute,
      bind: (...args: any[]) => createStatement(query, args),
    };
  };

  return {
    prepare: (query: string) => createStatement(query),
    batch: async (statements: any[]) => {
      return statements.map(() => ({ success: true }));
    },
  } as unknown as D1Database;
};

const createTestBindings = (customHandlers: Record<string, any> = {}): Bindings => ({
  DB: createMockDb(customHandlers),
  APP_ENV: 'development',
  BACKOFFICE_SECRET: 'test-backoffice-secret',
  CLERK_PUBLISHABLE_KEY: 'pk_test',
  CLERK_SECRET_KEY: 'sk_test',
  OPENROUTER_API_KEY: 'test-or-key',
  CORS_ORIGIN: 'http://localhost:4200',
  AI_BASE_URL: 'https://openrouter.ai/api/v1',
  AI_MODEL_PRIMARY: 'mock/primary',
  AI_MODEL_FALLBACK: 'mock/fallback',
});

// Lightweight request caller for express app in Node tests
async function callApp(
  app: any,
  method: string,
  url: string,
  headers: Record<string, string> = {},
  body?: any,
): Promise<{ status: number; body: any; headers: Record<string, any> }> {
  return new Promise((resolve) => {
    const normalizedHeaders: Record<string, string> = { host: 'localhost' };
    for (const [k, v] of Object.entries(headers)) {
      normalizedHeaders[k.toLowerCase()] = v;
    }

    const req: any = {
      method,
      url,
      originalUrl: url,
      headers: normalizedHeaders,
      get: (h: string) => normalizedHeaders[h.toLowerCase()],
      header: (h: string) => normalizedHeaders[h.toLowerCase()],
      body: body || {},
    };

    let statusCode = 200;
    const responseHeaders: Record<string, any> = {};
    let responseBody: any;

    const res: any = {
      statusCode: 200,
      headersSent: false,
      status: (code: number) => {
        statusCode = code;
        res.statusCode = code;
        return res;
      },
      getHeader: (k: string) => responseHeaders[k.toLowerCase()],
      setHeader: (k: string, v: string) => {
        responseHeaders[k.toLowerCase()] = v;
      },
      type: (t: string) => {
        responseHeaders['content-type'] = t;
        return res;
      },
      json: (data: any) => {
        res.headersSent = true;
        responseBody = data;
        resolve({ status: statusCode, body: responseBody, headers: responseHeaders });
      },
      send: (data: any) => {
        res.headersSent = true;
        responseBody = data;
        resolve({ status: statusCode, body: responseBody, headers: responseHeaders });
      },
    };

    app.handle(req, res, (err: any) => {
      if (err) {
        resolve({ status: 500, body: { error: err.message }, headers: responseHeaders });
      }
    });
  });
}

test('GET /health returns status ok', async () => {
  const bindings = createTestBindings();
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'GET', '/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('GET /openapi.json returns openapi spec', async () => {
  const bindings = createTestBindings();
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'GET', '/openapi.json');
  assert.equal(res.status, 200);
  assert.equal(res.body.openapi, '3.0.0');
});

test('GET /swagger returns html page', async () => {
  const bindings = createTestBindings();
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'GET', '/swagger');
  assert.equal(res.status, 200);
  assert.ok(typeof res.body === 'string' && res.body.includes('SwaggerUIBundle'));
});

test('GET /api/v1/clients requires therapist or admin role', async () => {
  const bindings = createTestBindings();
  const app = createExpressApp(bindings);

  // Client role attempting to list therapist clients
  const resForbidden = await callApp(app, 'GET', '/api/v1/clients', {
    'X-Dev-User': 'client',
  });
  assert.equal(resForbidden.status, 403);

  // Therapist role succeeds
  const resAllowed = await callApp(app, 'GET', '/api/v1/clients', {
    'X-Dev-User': 'therapist',
  });
  assert.equal(resAllowed.status, 200);
  assert.ok(Array.isArray(resAllowed.body));
});

test('POST /api/v1/clients creates a client', async () => {
  const mockClient = {
    id: 'client-123',
    display_name: 'Alice',
    status: 'active',
  };

  const bindings = createTestBindings({
    'SELECT * FROM clients WHERE id = ?': mockClient,
  });
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'POST',
    '/api/v1/clients',
    { 'X-Dev-User': 'therapist' },
    { display_name: 'Alice' },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.display_name, 'Alice');
});

test('POST /api/v1/messages/client/:clientId sends message if authorized', async () => {
  const mockClient = {
    id: 'client-1',
    therapist_user_id: 'mock-therapist-id',
    client_user_id: 'mock-client-id',
  };
  const mockMessage = {
    id: 'msg-1',
    client_id: 'client-1',
    sender_user_id: 'mock-therapist-id',
    body: 'Hello',
  };

  const bindings = createTestBindings({
    'SELECT therapist_user_id, client_user_id FROM clients WHERE id = ?': mockClient,
    'SELECT * FROM messages WHERE id = ?': mockMessage,
  });
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'POST',
    '/api/v1/messages/client/client-1',
    { 'X-Dev-User': 'therapist' },
    { body: 'Hello' },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.body, 'Hello');
});

test('GET /api/v1/backoffice/users requires admin role', async () => {
  const bindings = createTestBindings({
    'SELECT id, clerk_user_id, email, role FROM users': [
      { id: 'u1', email: 'test@example.com', role: 'therapist' },
    ],
  });
  const app = createExpressApp(bindings);

  // Therapist access forbidden
  const resForbidden = await callApp(app, 'GET', '/api/v1/backoffice/users', {
    'X-Dev-User': 'therapist',
  });
  assert.equal(resForbidden.status, 403);

  // Admin access allowed
  const resAdmin = await callApp(app, 'GET', '/api/v1/backoffice/users', {
    'X-Dev-User': 'admin',
  });
  assert.equal(resAdmin.status, 200);
  assert.equal(resAdmin.body.length, 1);
});

test('POST /api/v1/plans creates plan and activities', async () => {
  const mockPlan = {
    id: 'plan-1',
    title: 'Fine Motor Plan',
    status: 'active',
  };

  const bindings = createTestBindings({
    'SELECT therapist_user_id FROM clients WHERE id = ?': {
      therapist_user_id: 'mock-therapist-id',
    },
    'SELECT * FROM plans WHERE id = ?': mockPlan,
    'SELECT * FROM plan_activities WHERE plan_id = ?': [
      { id: 'act-1', title: 'Clay kneading', sort_order: 0 },
    ],
  });
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'POST',
    '/api/v1/plans',
    { 'X-Dev-User': 'therapist' },
    {
      client_id: 'client-1',
      title: 'Fine Motor Plan',
      activities: [{ title: 'Clay kneading', durationMinutes: 10 }],
    },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.title, 'Fine Motor Plan');
  assert.equal(res.body.activities.length, 1);
});

test('PUT /api/v1/me/role updates role', async () => {
  const mockUser = {
    id: 'u-1',
    clerk_user_id: 'mock-therapist-id',
    role: 'therapist',
    email: 'test@example.com',
  };

  const bindings = createTestBindings({
    'SELECT * FROM users WHERE clerk_user_id = ?': mockUser,
  });
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'PUT',
    '/api/v1/me/role',
    { 'X-Dev-User': 'therapist' },
    { role: 'therapist' },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.role, 'therapist');
});

test('PUT /api/v1/me/role rejects invalid role', async () => {
  const bindings = createTestBindings();
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'PUT',
    '/api/v1/me/role',
    { 'X-Dev-User': 'therapist' },
    { role: 'superadmin' },
  );

  assert.equal(res.status, 400);
});

test('GET /api/v1/plans/me returns plan with activities for client', async () => {
  const mockClient = { id: 'client-1' };
  const mockPlan = { id: 'plan-1', client_id: 'client-1', title: 'Daily Plan' };

  const bindings = createTestBindings({
    'SELECT id FROM clients WHERE client_user_id = ?': mockClient,
    'SELECT * FROM plans WHERE client_id = ? AND status = ?': mockPlan,
    'SELECT * FROM plan_activities WHERE plan_id = ? ORDER BY sort_order ASC': [
      { id: 'act-1', title: 'Stretching', sort_order: 0 },
    ],
    'SELECT COUNT(*) AS total_activities FROM plan_activities WHERE plan_id = ?': { total_activities: 1 },
    'SELECT COUNT(*) AS completion_count': { completion_count: 0 },
    'SELECT COUNT(DISTINCT activity_id) AS weekly_completed_activities': { weekly_completed_activities: 0 },
  });
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'GET', '/api/v1/plans/me', {
    'X-Dev-User': 'client',
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.title, 'Daily Plan');
  assert.equal(res.body.activities.length, 1);
  assert.equal(res.body.statistics.total_activities, 1);
});

test('POST /api/v1/progress/activities/:activityId/completions logs progress', async () => {
  const mockClient = { id: 'client-1' };
  const mockCompletion = {
    id: 'comp-1',
    activity_id: 'act-1',
    client_id: 'client-1',
    effort: 'Easy',
    note: 'Completed without pain',
  };

  const bindings = createTestBindings({
    'SELECT id FROM clients WHERE client_user_id = ?': mockClient,
    'SELECT * FROM activity_completions WHERE id = ?': mockCompletion,
  });
  const app = createExpressApp(bindings);

  const res = await callApp(
    app,
    'POST',
    '/api/v1/progress/activities/act-1/completions',
    { 'X-Dev-User': 'client' },
    { effort: 'Easy', note: 'Completed without pain' },
  );

  assert.equal(res.status, 200);
  assert.equal(res.body.effort, 'Easy');
});

test('GET /api/v1/progress/client/:clientId returns activity completions', async () => {
  const mockClient = {
    id: 'client-1',
    therapist_user_id: 'mock-therapist-id',
    client_user_id: 'mock-client-id',
  };

  const bindings = createTestBindings({
    'SELECT therapist_user_id, client_user_id FROM clients WHERE id = ?': mockClient,
    'SELECT ac.*, pa.title AS activity_title': [
      { id: 'comp-1', activity_title: 'Stretching', effort: 'Medium' },
    ],
  });
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'GET', '/api/v1/progress/client/client-1', {
    'X-Dev-User': 'therapist',
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.length, 1);
  assert.equal(res.body[0].activity_title, 'Stretching');
});

test('DELETE /api/v1/clients/:id deletes client and linked records', async () => {
  const mockClient = {
    id: 'client-1',
    therapist_user_id: 'mock-therapist-id',
  };

  const bindings = createTestBindings({
    'SELECT id FROM clients WHERE id = ? AND therapist_user_id = ?': mockClient,
  });
  const app = createExpressApp(bindings);

  const res = await callApp(app, 'DELETE', '/api/v1/clients/client-1', {
    'X-Dev-User': 'therapist',
  });

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { success: true });
});
