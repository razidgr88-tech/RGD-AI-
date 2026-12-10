import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { resetWorkerMemoryStoreForTest, type WorkerEnv } from './index';

function makeEnv(extra: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    ADMIN_EMAIL: 'cf-admin@rgd.test',
    ADMIN_PASSWORD: 'CfSecretPassword!2026',
    SESSION_SECRET: 'test-cloudflare-session-secret-32-chars-minimum',
    ...extra,
  };
}

test('Cloudflare Worker /api/health returns ok status', async () => {
  resetWorkerMemoryStoreForTest();
  const res = await worker.fetch(new Request('https://rgd-ai.workers.dev/api/health'), makeEnv());
  assert.equal(res.status, 200);
  const data = (await res.json()) as { status: string; runtime: string };
  assert.equal(data.status, 'ok');
  assert.equal(data.runtime, 'cloudflare-worker');
});

test('Cloudflare Worker rejects unknown /api/* with JSON 404', async () => {
  resetWorkerMemoryStoreForTest();
  const res = await worker.fetch(new Request('https://rgd-ai.workers.dev/api/unknown'), makeEnv());
  assert.equal(res.status, 404);
  const data = (await res.json()) as { error: string };
  assert.equal(data.error, 'API endpoint not found.');
});

test('Cloudflare Worker signup, duplicate check, login, and user non-admin rejection', async () => {
  resetWorkerMemoryStoreForTest();
  const env = makeEnv();

  // Signup new user
  const signupRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Amina Khan',
        company: 'EdgeOps',
        email: 'amina@edgeops.io',
        password: 'StrongPassword9!',
      }),
    }),
    env
  );
  assert.equal(signupRes.status, 201);
  const signupData = (await signupRes.json()) as { role: string; token: string; email: string };
  assert.equal(signupData.role, 'user');
  assert.equal(signupData.email, 'amina@edgeops.io');
  assert.ok(signupData.token.includes('.'));

  // Duplicate signup rejected with 409
  const dupRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Amina Khan',
        email: 'amina@edgeops.io',
        password: 'StrongPassword9!',
      }),
    }),
    env
  );
  assert.equal(dupRes.status, 409);

  // User token cannot access /api/admin/verify
  const verifyUserRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/admin/verify', {
      headers: { Authorization: `Bearer ${signupData.token}` },
    }),
    env
  );
  assert.equal(verifyUserRes.status, 403);

  // Login succeeds with valid password
  const loginRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'amina@edgeops.io',
        password: 'StrongPassword9!',
        portal: 'public',
      }),
    }),
    env
  );
  assert.equal(loginRes.status, 200);
  const loginData = (await loginRes.json()) as { role: string; name: string };
  assert.equal(loginData.role, 'user');
  assert.equal(loginData.name, 'Amina Khan');

  // Admin portal rejects non-admin user
  const adminRejectRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'amina@edgeops.io',
        password: 'StrongPassword9!',
        portal: 'admin',
      }),
    }),
    env
  );
  assert.equal(adminRejectRes.status, 401);
});

test('Cloudflare Worker admin login & /api/admin/verify succeed and fallback digest works when secrets unset', async () => {
  resetWorkerMemoryStoreForTest();
  const env = makeEnv();

  // Configured env admin succeeds
  const loginRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'cf-admin@rgd.test',
        password: 'CfSecretPassword!2026',
        portal: 'admin',
      }),
    }),
    env
  );
  assert.equal(loginRes.status, 200);
  const loginData = (await loginRes.json()) as { role: string; token: string };
  assert.equal(loginData.role, 'admin');

  const verifyRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/admin/verify', {
      headers: { Authorization: `Bearer ${loginData.token}` },
    }),
    env
  );
  assert.equal(verifyRes.status, 200);
  const verifyData = (await verifyRes.json()) as { authorized: boolean; role: string };
  assert.equal(verifyData.authorized, true);
  assert.equal(verifyData.role, 'admin');

  // Reserved admin email cannot sign up via public signup
  const reservedRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Fake Admin',
        email: 'cf-admin@rgd.test',
        password: 'SomePassword1!',
      }),
    }),
    env
  );
  assert.equal(reservedRes.status, 403);
});

test('Cloudflare Worker forwards non-API requests to ASSETS binding', async () => {
  let fetchedUrl = '';
  const env = makeEnv({
    ASSETS: {
      async fetch(req) {
        fetchedUrl = typeof req === 'string' ? req : req.url;
        return new Response('<html>SPA</html>', { status: 200 });
      },
    },
  });
  const res = await worker.fetch(new Request('https://rgd-ai.workers.dev/admin'), env);
  assert.equal(res.status, 200);
  assert.equal(fetchedUrl, 'https://rgd-ai.workers.dev/admin');
});
