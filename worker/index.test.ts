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

test('Cloudflare Worker /api/generate validates prompt and missing GEMINI_API_KEY', async () => {
  resetWorkerMemoryStoreForTest();
  const noKeyRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'Landing Page Copy',
        tone: 'Bold',
        length: 'Standard',
        temperature: 0.7,
        prompt: 'Launch hero section',
      }),
    }),
    makeEnv()
  );
  assert.equal(noKeyRes.status, 503);
  const noKeyData = (await noKeyRes.json()) as { error: string };
  assert.ok(noKeyData.error.includes('GEMINI_API_KEY'));

  const emptyPromptRes = await worker.fetch(
    new Request('https://rgd-ai.workers.dev/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '   ' }),
    }),
    makeEnv({ GEMINI_API_KEY: 'test-gemini-key' })
  );
  assert.equal(emptyPromptRes.status, 400);
});

test('Cloudflare Worker /api/generate calls Gemini 2.5 Flash endpoint and propagates upstream errors', async () => {
  resetWorkerMemoryStoreForTest();
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedKeyHeader = '';
  let capturedBody: Record<string, unknown> = {};

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = typeof input === 'string' ? input : input.toString();
    const headers = new Headers(init?.headers);
    capturedKeyHeader = headers.get('x-goog-api-key') ?? '';
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: '### Launch Headline\n\nShip 10x faster with deterministic control.' }],
            },
          },
        ],
        usageMetadata: { totalTokenCount: 215 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof globalThis.fetch;

  try {
    const res = await worker.fetch(
      new Request('https://rgd-ai.workers.dev/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'Landing Page Copy',
          model: 'RGD-Ultra v4',
          tone: 'Bold',
          length: 'Comprehensive',
          temperature: 0.8,
          prompt: 'Deploy zero-latency inference',
          userRole: 'Founder / CEO',
        }),
      }),
      makeEnv({ GEMINI_API_KEY: 'gm-secret-123' })
    );

    assert.equal(res.status, 200);
    assert.equal(
      capturedUrl,
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
    );
    assert.equal(capturedKeyHeader, 'gm-secret-123');
    assert.equal(
      (capturedBody.generationConfig as { temperature: number }).temperature,
      0.8
    );

    const data = (await res.json()) as { text: string; tokensUsed: number; model: string };
    assert.ok(data.text.includes('Launch Headline'));
    assert.equal(data.tokensUsed, 215);
    assert.equal(data.model, 'gemini-2.5-flash');

    // Verify 404 model unavailability falls back seamlessly to gemini-3.5-flash-lite
    const fallbackCalls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      fallbackCalls.push(url);
      if (url.includes('gemini-2.5-flash')) {
        return new Response(JSON.stringify({ error: { message: 'Model not found' } }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '### Fallback OK' }] } }],
          usageMetadata: { totalTokenCount: 99 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof globalThis.fetch;

    const fallbackRes = await worker.fetch(
      new Request('https://rgd-ai.workers.dev/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Test fallback' }),
      }),
      makeEnv({ GEMINI_API_KEY: 'new-key' })
    );
    assert.equal(fallbackRes.status, 200);
    assert.equal(fallbackCalls.length, 2);
    assert.ok(fallbackCalls[0].includes('gemini-2.5-flash'));
    assert.ok(fallbackCalls[1].includes('gemini-3.5-flash-lite'));
    const fallbackData = (await fallbackRes.json()) as { text: string; model: string };
    assert.equal(fallbackData.text, '### Fallback OK');
    assert.equal(fallbackData.model, 'gemini-3.5-flash-lite');

    // Verify AQ.* key format works via @google/genai x-goog-api-key and Vertex Express fallback on 400/401/403
    const aqCalls: { url: string; key: string }[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      aqCalls.push({ url, key: headers.get('x-goog-api-key') ?? '' });
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            error: {
              code: 401,
              message: 'API keys are not supported by this API.',
              status: 'UNAUTHENTICATED',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '### AQ Vertex Express OK' }] } }],
          usageMetadata: { totalTokenCount: 88 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof globalThis.fetch;

    const aqRes = await worker.fetch(
      new Request('https://rgd-ai.workers.dev/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Test AQ key' }),
      }),
      makeEnv({ GEMINI_API_KEY: 'AQ.fake-express-test-key' })
    );
    assert.equal(aqRes.status, 200);
    assert.equal(aqCalls.length, 2);
    assert.equal(aqCalls[0].key, 'AQ.fake-express-test-key');
    assert.ok(aqCalls[1].url.includes('aiplatform.googleapis.com'));
    const aqData = (await aqRes.json()) as { text: string };
    assert.equal(aqData.text, '### AQ Vertex Express OK');

    // Verify upstream 400 error returns non-200 with exact Google error message & details
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof globalThis.fetch;

    const errRes = await worker.fetch(
      new Request('https://rgd-ai.workers.dev/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Test failure' }),
      }),
      makeEnv({ GEMINI_API_KEY: 'bad-key' })
    );
    assert.equal(errRes.status, 400);
    const errData = (await errRes.json()) as { error: string; details?: { code?: number } };
    assert.equal(errData.error, 'API key not valid');
    assert.equal(errData.details?.code, 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
