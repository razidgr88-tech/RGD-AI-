import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_DB_STATE,
  PERSONA_ROLES,
  PROFILE_STORAGE_KEY,
  STORAGE_KEY,
  buildGenerationRecord,
  buildSandboxOutput,
  buildStudioOutput,
  canRunGeneration,
  computeAdminKpis,
  createAuditLogEntry,
  deductCredits,
  filterUsers,
  generateSecretKeyString,
  getPlanCredits,
  getPlanPrice,
} from './rgdEngine';
import {
  buildStudioGeminiRequest,
  extractGoogleApiError,
} from './geminiPrompt';

test('storage key uses rgd_ai_db_v2 and profile storage key is set', () => {
  assert.equal(STORAGE_KEY, 'rgd_ai_db_v2');
  assert.equal(PROFILE_STORAGE_KEY, 'rgd_user_profile_v1');
});

test('default profile omits hardcoded sample names and defines exact 7 persona roles', () => {
  assert.equal(INITIAL_DB_STATE.userProfile.name, '');
  assert.equal(INITIAL_DB_STATE.userProfile.company, '');
  assert.equal(INITIAL_DB_STATE.userProfile.role, '');
  assert.deepEqual([...PERSONA_ROLES], [
    'Founder / CEO',
    'Software Engineer',
    'Product Manager',
    'Content Creator / Marketer',
    'Recruiter / Hiring Manager',
    'Student / Researcher',
    'Other',
  ]);
});

test('pricing calculates monthly and 25% annual discount accurately', () => {
  assert.equal(getPlanPrice('Starter', 'monthly'), 29);
  assert.equal(getPlanPrice('Starter', 'annual'), 22);
  assert.equal(getPlanPrice('Pro', 'monthly'), 89);
  assert.equal(getPlanPrice('Pro', 'annual'), 67);
  assert.equal(getPlanPrice('Enterprise', 'monthly'), 249);
  assert.equal(getPlanPrice('Enterprise', 'annual'), 187);
  assert.equal(getPlanPrice('Pro', 'annual', { Starter: 39, Pro: 100, Enterprise: 299 }, 20), 80);
});

test('plan credits map to tier allowances', () => {
  assert.equal(getPlanCredits('Starter'), 5000);
  assert.equal(getPlanCredits('Pro'), 25000);
  assert.equal(getPlanCredits('Enterprise'), 100000);
});

test('credit guard and deduction enforce credit threshold', () => {
  assert.equal(canRunGeneration(50), true);
  assert.equal(canRunGeneration(49), false);
  assert.equal(deductCredits(7450, 50), 7400);
  assert.equal(deductCredits(100, 25), 75);
  assert.throws(() => deductCredits(30, 50), /Insufficient neural credits/);
});

test('admin KPIs and audit log helper work accurately', () => {
  const kpis = computeAdminKpis(INITIAL_DB_STATE);
  assert.equal(kpis.totalUsers, 14820);
  assert.equal(kpis.mrr, 142850);
  assert.equal(kpis.activeModelsCount, 3);

  const entry = createAuditLogEntry('bilaldgr88@gmail.com', 'Security', 'Enabled PII tokenization');
  assert.equal(entry.actor, 'bilaldgr88@gmail.com');
  assert.equal(entry.category, 'Security');
  assert.ok(entry.id.startsWith('aud_'));
});

test('user search and plan filtering work accurately', () => {
  const enterpriseUsers = filterUsers(INITIAL_DB_STATE.managedUsers, '', 'Enterprise');
  assert.equal(enterpriseUsers.length, 3);

  const searchTokyo = filterUsers(INITIAL_DB_STATE.managedUsers, 'tokyo', 'All');
  assert.equal(searchTokyo.length, 1);
  assert.equal(searchTokyo[0].name, 'Kenji Takahashi');
});

test('API key generator returns rgd_live_ prefixed secret', () => {
  const key = generateSecretKeyString();
  assert.ok(key.startsWith('rgd_live_'));
  assert.ok(key.length >= 25);
});

test('sandbox, studio, and Gemini prompt builder incorporate parameters cleanly', () => {
  const sql = buildSandboxOutput('SQL Query', 'enterprise churn cohorts');
  assert.ok(sql.includes('SELECT'));
  assert.ok(sql.includes('enterprise churn cohorts'));

  const studio = buildStudioOutput({
    tool: 'Code Architect',
    model: 'RGD-Coder Pro',
    tone: 'Technical',
    length: 'Standard',
    temperature: 0.4,
    prompt: 'rate limiter middleware',
  });
  assert.ok(studio.includes('RGD-Coder Pro'));
  assert.ok(studio.includes('rate limiter middleware'));

  const geminiReq = buildStudioGeminiRequest({
    tool: 'Landing Page Copy',
    model: 'RGD-Ultra v4',
    tone: 'Bold',
    length: 'Comprehensive',
    temperature: 1.5,
    prompt: 'AI observability control plane',
    brandVoice: 'Sharp, direct B2B messaging.',
    userRole: 'Founder / CEO',
  });
  assert.equal(geminiReq.temperature, 1.0);
  assert.ok(geminiReq.systemInstruction.includes('landing page copy'));
  assert.ok(geminiReq.systemInstruction.includes('Founder / CEO'));
  assert.ok(geminiReq.systemInstruction.includes('Sharp, direct B2B messaging.'));
  assert.ok(geminiReq.userPrompt.includes('Workflow Tool: Landing Page Copy'));
  assert.ok(geminiReq.userPrompt.includes('Voice Tone: Bold'));
  assert.ok(geminiReq.userPrompt.includes('Target Length: Comprehensive'));
  assert.ok(geminiReq.userPrompt.includes('AI observability control plane'));

  const record = buildGenerationRecord({
    tool: 'Blog Post',
    model: 'RGD-Ultra v4',
    tone: 'Professional',
    prompt: 'edge scaling notes',
    output: '### Edge Scaling\nFast routing.',
    tokensUsed: 321,
  });
  assert.equal(record.tokensUsed, 321);

  const parsedErr = extractGoogleApiError({
    status: 403,
    message: JSON.stringify({
      error: {
        code: 403,
        message: 'Requests from referer <empty> are blocked.',
        status: 'PERMISSION_DENIED',
      },
    }),
  });
  assert.equal(parsedErr.status, 403);
  assert.equal(parsedErr.message, 'Requests from referer <empty> are blocked.');

  const plainErr = extractGoogleApiError(new Error('Upstream socket closed'));
  assert.equal(plainErr.status, 502);
  assert.equal(plainErr.message, 'Upstream socket closed');
});
