import assert from 'node:assert/strict';
import test from 'node:test';
import { getMeProfile, type MeBindings } from './me';
import { resolveAuthLookup } from '../middleware/auth';

const createPrepareMock = (value: any, shouldThrow = false) => ({
  bind: () => ({
    first: async () => {
      if (shouldThrow) throw new Error('db failure');
      return value;
    },
  }),
});

const createBindings = (value: any, shouldThrow = false): MeBindings => ({
  DB: {
    prepare: () => createPrepareMock(value, shouldThrow),
  } as unknown as MeBindings['DB'],
  APP_ENV: 'production',
  BACKOFFICE_SECRET: 'backoffice-secret',
  CLERK_JWKS_URL: undefined,
  CLERK_ISSUER: undefined,
});

test('GET /me returns empty profile when user does not exist', async () => {
  const bindings = createBindings(null);
  const result = await getMeProfile(bindings, 'mock-client-id');
  assert.deepEqual(result, {
    id: null,
    clerk_user_id: 'mock-client-id',
    role: 'none',
    name: null,
    email: null,
  });
});

test('GET /me returns existing user record', async () => {
  const userRow = {
    id: 'user-1',
    clerk_user_id: 'existing-id',
    role: 'client',
    name: 'Jane Doe',
    email: 'jane@example.com',
  };
  const bindings = createBindings(userRow);
  const result = await getMeProfile(bindings, 'existing-id');
  assert.equal(result, userRow);
});

test('GET /me propagates DB read failures', async () => {
  const bindings = createBindings(null, true);
  await assert.rejects(async () => {
    await getMeProfile(bindings, 'broken-db-id');
  }, /db failure/);
});

test('auth helper rejects missing bearer token for production', async () => {
  const bindings = createBindings(null);
  await assert.rejects(async () => {
    await resolveAuthLookup(
      {
        authorization: undefined,
        devUser: undefined,
      },
      bindings,
    );
  }, /Missing bearer token/);
});

test('auth helper supports dev bypass', async () => {
  const bindings = createBindings(null);
  const identity = await resolveAuthLookup(
    {
      authorization: undefined,
      devUser: 'therapist',
    },
    { ...bindings, APP_ENV: 'development' },
  );

  assert.deepEqual(identity, {
    userId: 'mock-therapist-id',
    role: 'therapist',
  });
});
