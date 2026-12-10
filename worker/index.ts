import { GoogleGenAI } from '@google/genai';
import {
  buildStudioGeminiRequest,
  extractGoogleApiError,
} from '../src/utils/geminiPrompt';
import type { StudioLength, StudioTone, StudioTool } from '../src/types/rgd';

export interface WorkerKvNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface WorkerAssetFetcher {
  fetch(input: Request | string): Promise<Response>;
}

export interface WorkerEnv {
  ADMIN_EMAIL?: string;
  ADMIN_GMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_PASSCODE?: string;
  ADMIN_PASS?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  GOOGLE_API_KEY?: string;
  GOOGLE_GENAI_API_KEY?: string;
  GEMINI_KEY?: string;
  USERS_KV?: WorkerKvNamespace;
  ASSETS?: WorkerAssetFetcher;
}

interface StoredUserAccount {
  id: string;
  email: string;
  name: string;
  company: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionPayload {
  sub: string;
  role: 'admin' | 'user';
  exp: number;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const PBKDF2_ITERATIONS = 100_000;

// Fallback SHA-256 email digest & salted PBKDF2-SHA256 hash when Cloudflare Secrets are unset
const ADMIN_EMAIL_SHA256 = '1f1f941aadecfad4301183e840e0a25e3922417afda5603ae63833cecc4f9e42';
const ADMIN_PASS_PBKDF2_SALT = '48788ed0a5855335fd32e4ba92043244';
const ADMIN_PASS_PBKDF2_HEX = '1130207d861fb438f51a0ba2a0fa14bfe42260e612656c04497fdb389c2ae38a';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Fast per-isolate map; paired with Cache API and optional KV binding for edge persistence.
const memoryUsers = new Map<string, StoredUserAccount>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function getEnvSecret(env: WorkerEnv, keys: Array<keyof WorkerEnv>): string {
  for (const key of keys) {
    const val = env[key];
    if (typeof val !== 'string') continue;
    const raw = val.trim().replace(/^['"]|['"]$/g, '').trim();
    if (!raw) continue;
    const upper = raw.toUpperCase();
    if (
      upper.startsWith('MY_') ||
      upper.startsWith('YOUR_') ||
      upper === 'UNDEFINED' ||
      upper === 'NULL'
    ) {
      continue;
    }
    return raw;
  }
  return '';
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return new Uint8Array(0);
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  if (!str) return new Uint8Array(0);
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

async function timingSafeUtf8Equal(a: string, b: string): Promise<boolean> {
  const [aDigest, bDigest] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  return timingSafeBytesEqual(aDigest, bDigest);
}

async function hashUserPassword(password: string, saltHex: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(saltBytes),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function isAdminEmail(normalizedEmail: string, env: WorkerEnv): Promise<boolean> {
  const secretEmail = getEnvSecret(env, ['ADMIN_EMAIL', 'ADMIN_GMAIL']).toLowerCase();
  if (secretEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(secretEmail)) {
    return timingSafeUtf8Equal(normalizedEmail, secretEmail);
  }
  const incomingDigest = await sha256Bytes(normalizedEmail);
  return timingSafeBytesEqual(incomingDigest, hexToBytes(ADMIN_EMAIL_SHA256));
}

async function verifyAdminPassword(password: string, env: WorkerEnv): Promise<boolean> {
  const secretPass = getEnvSecret(env, ['ADMIN_PASSWORD', 'ADMIN_PASSCODE', 'ADMIN_PASS']);
  if (secretPass && !/^(my_|your_|change_me|placeholder)/i.test(secretPass)) {
    return timingSafeUtf8Equal(password, secretPass);
  }
  const derivedHex = await hashUserPassword(password, ADMIN_PASS_PBKDF2_SALT);
  return timingSafeBytesEqual(hexToBytes(derivedHex), hexToBytes(ADMIN_PASS_PBKDF2_HEX));
}

async function getSessionHmacKey(env: WorkerEnv): Promise<CryptoKey> {
  const configuredSecret = getEnvSecret(env, ['SESSION_SECRET']);
  const material = configuredSecret
    ? encoder.encode(configuredSecret)
    : await sha256Bytes(
        `rgd-worker-session:${ADMIN_EMAIL_SHA256}:${ADMIN_PASS_PBKDF2_HEX}:${getEnvSecret(env, ['ADMIN_PASSWORD', 'ADMIN_EMAIL'])}`
      );

  return crypto.subtle.importKey(
    'raw',
    new Uint8Array(material),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signSessionToken(payload: SessionPayload, env: WorkerEnv): Promise<string> {
  const encoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getSessionHmacKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifySessionToken(token: string, env: WorkerEnv): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const key = await getSessionHmacKey(env);
    const sigBytes = fromBase64Url(providedSig);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      new Uint8Array(sigBytes),
      encoder.encode(encoded)
    );
    if (!valid) return null;

    const parsed = JSON.parse(decoder.decode(fromBase64Url(encoded))) as SessionPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'user') return null;
    return parsed;
  } catch {
    return null;
  }
}

interface CloudflareDefaultCache {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
}

function getEdgeCache(): CloudflareDefaultCache | undefined {
  try {
    return (globalThis as { caches?: { default?: CloudflareDefaultCache } }).caches?.default;
  } catch {
    return undefined;
  }
}

function getUserCacheRequest(normalizedEmail: string): Request {
  return new Request(`https://rgd-users.internal/v1/user/${encodeURIComponent(normalizedEmail)}`);
}

async function loadStoredUser(
  normalizedEmail: string,
  env: WorkerEnv
): Promise<StoredUserAccount | null> {
  const memHit = memoryUsers.get(normalizedEmail);
  if (memHit) return memHit;

  if (env.USERS_KV) {
    try {
      const raw = await env.USERS_KV.get(`user:${normalizedEmail}`);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredUserAccount;
        memoryUsers.set(normalizedEmail, parsed);
        return parsed;
      }
    } catch {
      // Fall through cleanly
    }
  }

  const cache = getEdgeCache();
  if (cache) {
    try {
      const cachedRes = await cache.match(getUserCacheRequest(normalizedEmail));
      if (cachedRes) {
        const parsed = (await cachedRes.json()) as StoredUserAccount;
        memoryUsers.set(normalizedEmail, parsed);
        return parsed;
      }
    } catch {
      // Ignore cache read failures
    }
  }

  return null;
}

async function saveStoredUser(account: StoredUserAccount, env: WorkerEnv): Promise<void> {
  const key = account.email.toLowerCase();
  memoryUsers.set(key, account);

  if (env.USERS_KV) {
    try {
      await env.USERS_KV.put(`user:${key}`, JSON.stringify(account));
    } catch {
      // Keep memory & cache fallback active
    }
  }

  const cache = getEdgeCache();
  if (cache) {
    try {
      await cache.put(
        getUserCacheRequest(key),
        new Response(JSON.stringify(account), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'public, max-age=31536000',
          },
        })
      );
    } catch {
      // Ignore cache write errors in isolated test runs
    }
  }
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function handleSignup(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  const rawCompany = typeof body.company === 'string' ? body.company.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email : '';
  const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';

  if (rawName.length < 2) {
    return jsonResponse({ error: 'Enter your full name (at least 2 characters).' }, 400);
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return jsonResponse({ error: 'Enter a valid email address.' }, 400);
  }

  if (rawPassword.length < 6) {
    return jsonResponse({ error: 'Password must be at least 6 characters long.' }, 400);
  }

  if (await isAdminEmail(normalizedEmail, env)) {
    return jsonResponse(
      { error: 'This email address is reserved. Please switch to the Sign In tab instead.' },
      403
    );
  }

  const existing = await loadStoredUser(normalizedEmail, env);
  if (existing) {
    return jsonResponse(
      {
        error: 'An account with this email already exists. Please sign in instead.',
        code: 'ACCOUNT_EXISTS',
      },
      409
    );
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);

  const idBytes = new Uint8Array(6);
  crypto.getRandomValues(idBytes);

  const account: StoredUserAccount = {
    id: `usr_${bytesToHex(idBytes)}`,
    email: normalizedEmail,
    name: rawName,
    company: rawCompany || `${rawName.split(/\s+/)[0]}'s Workspace`,
    salt,
    passwordHash: await hashUserPassword(rawPassword, salt),
    createdAt: new Date().toISOString(),
  };

  await saveStoredUser(account, env);

  const token = await signSessionToken(
    {
      sub: normalizedEmail,
      role: 'user',
      exp: Date.now() + TOKEN_TTL_MS,
    },
    env
  );

  return jsonResponse(
    {
      role: 'user',
      email: account.email,
      name: account.name,
      company: account.company,
      isNewUser: true,
      token,
    },
    201
  );
}

async function handleLogin(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawEmail = typeof body.email === 'string' ? body.email : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';
  const portal = body.portal === 'admin' ? 'admin' : 'public';

  const normalizedEmail = rawEmail.trim().toLowerCase();
  const cleanPassword = rawPassword.trim();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return jsonResponse({ error: 'Enter a valid email address.' }, 400);
  }
  if (!cleanPassword) {
    return jsonResponse({ error: 'Password is required.' }, 400);
  }

  if (portal === 'admin') {
    const emailOk = await isAdminEmail(normalizedEmail, env);
    const passOk = emailOk ? await verifyAdminPassword(cleanPassword, env) : false;
    if (!emailOk || !passOk) {
      return jsonResponse({ error: 'Invalid administrator email or password.' }, 401);
    }

    const token = await signSessionToken(
      {
        sub: normalizedEmail,
        role: 'admin',
        exp: Date.now() + TOKEN_TTL_MS,
      },
      env
    );

    return jsonResponse({
      role: 'admin',
      email: normalizedEmail,
      name: 'System Administrator',
      token,
    });
  }

  if (await isAdminEmail(normalizedEmail, env)) {
    if (!(await verifyAdminPassword(cleanPassword, env))) {
      return jsonResponse({ error: 'Invalid email or password.' }, 401);
    }

    const token = await signSessionToken(
      {
        sub: normalizedEmail,
        role: 'admin',
        exp: Date.now() + TOKEN_TTL_MS,
      },
      env
    );

    return jsonResponse({
      role: 'admin',
      email: normalizedEmail,
      name: 'System Administrator',
      token,
    });
  }

  const userRecord = await loadStoredUser(normalizedEmail, env);
  if (!userRecord) {
    return jsonResponse(
      {
        error: 'No account found for this email. Switch to Create Account to sign up.',
        code: 'ACCOUNT_NOT_FOUND',
      },
      401
    );
  }

  const incomingHex = await hashUserPassword(cleanPassword, userRecord.salt);
  if (!timingSafeBytesEqual(hexToBytes(incomingHex), hexToBytes(userRecord.passwordHash))) {
    return jsonResponse({ error: 'Invalid email or password.' }, 401);
  }

  const token = await signSessionToken(
    {
      sub: normalizedEmail,
      role: 'user',
      exp: Date.now() + TOKEN_TTL_MS,
    },
    env
  );

  return jsonResponse({
    role: 'user',
    email: userRecord.email,
    name: userRecord.name,
    company: userRecord.company,
    token,
  });
}

async function handleAdminVerify(request: Request, env: WorkerEnv): Promise<Response> {
  const token = extractBearerToken(request);
  if (!token) {
    return jsonResponse({ error: 'Authentication required.' }, 401);
  }
  const session = await verifySessionToken(token, env);
  if (!session) {
    return jsonResponse({ error: 'Session expired or invalid.' }, 401);
  }
  if (session.role !== 'admin') {
    return jsonResponse({ error: 'Administrator privileges required.' }, 403);
  }
  return jsonResponse({ authorized: true, email: session.sub, role: session.role });
}

async function runWorkerGeminiAttempt(params: {
  apiKey: string;
  vertexai: boolean;
  models: string[];
  systemInstruction: string;
  userPrompt: string;
  temperature: number;
}): Promise<
  | { ok: true; text: string; tokensUsed: number; model: string }
  | { ok: false; status: number; message: string; details?: unknown }
> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    ...(params.vertexai ? { vertexai: true } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
        globalThis.fetch(input, init)) as typeof fetch,
    },
  });

  let lastFailure: { status: number; message: string; details?: unknown } = {
    status: 502,
    message: 'Unable to reach Gemini generation service.',
  };

  for (const geminiModel of params.models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: geminiModel,
          contents: params.userPrompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: params.temperature,
          },
        });

        const text = (response.text ?? '').trim();
        if (!text) {
          return {
            ok: false,
            status: 502,
            message: 'Gemini returned an empty response. Please refine your prompt and retry.',
          };
        }

        const tokensUsed =
          typeof response.usageMetadata?.totalTokenCount === 'number'
            ? response.usageMetadata.totalTokenCount
            : Math.max(1, Math.ceil(text.length / 4));

        return {
          ok: true,
          text,
          tokensUsed,
          model: geminiModel,
        };
      } catch (err) {
        const extracted = extractGoogleApiError(err);
        lastFailure = {
          status: extracted.status,
          message: extracted.message,
          details: extracted.details,
        };

        if (extracted.status === 404 && geminiModel !== params.models[params.models.length - 1]) {
          break;
        }
        if ((extracted.status === 429 || extracted.status >= 500) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        return {
          ok: false,
          status: extracted.status,
          message: extracted.message,
          details: extracted.details,
        };
      }
    }
  }

  return {
    ok: false,
    status: lastFailure.status,
    message: lastFailure.message,
    details: lastFailure.details,
  };
}

async function handleGenerate(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return jsonResponse({ error: 'Prompt brief cannot be empty.' }, 400);
  }

  const apiKey = getEnvSecret(env, [
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GENAI_API_KEY',
    'GEMINI_KEY',
  ]);
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'AI service key (GEMINI_API_KEY) is not configured in Cloudflare Worker Runtime variables and secrets.',
      },
      503
    );
  }

  const tool = (typeof body.tool === 'string' ? body.tool : 'Landing Page Copy') as StudioTool;
  const model = typeof body.model === 'string' ? body.model : 'RGD-Ultra v4';
  const tone = (typeof body.tone === 'string' ? body.tone : 'Professional') as StudioTone;
  const length = (typeof body.length === 'string' ? body.length : 'Standard') as StudioLength;
  const temperature = typeof body.temperature === 'number' ? body.temperature : 0.6;
  const brandVoice = typeof body.brandVoice === 'string' ? body.brandVoice : undefined;
  const userRole = typeof body.userRole === 'string' ? body.userRole : undefined;

  const built = buildStudioGeminiRequest({
    tool,
    model,
    tone,
    length,
    temperature,
    prompt,
    brandVoice,
    userRole,
  });

  const candidateModels = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];
  const primaryResult = await runWorkerGeminiAttempt({
    apiKey,
    vertexai: false,
    models: candidateModels,
    systemInstruction: built.systemInstruction,
    userPrompt: built.userPrompt,
    temperature: built.temperature,
  });

  if (primaryResult.ok) {
    return jsonResponse({
      text: primaryResult.text,
      tokensUsed: primaryResult.tokensUsed,
      model: primaryResult.model,
    });
  }

  // AQ.* keys may be either Google AI Studio auth keys or Vertex AI Express Mode keys.
  if (
    apiKey.startsWith('AQ.') &&
    (primaryResult.status === 400 || primaryResult.status === 401 || primaryResult.status === 403)
  ) {
    const vertexResult = await runWorkerGeminiAttempt({
      apiKey,
      vertexai: true,
      models: candidateModels,
      systemInstruction: built.systemInstruction,
      userPrompt: built.userPrompt,
      temperature: built.temperature,
    });

    if (vertexResult.ok) {
      return jsonResponse({
        text: vertexResult.text,
        tokensUsed: vertexResult.tokensUsed,
        model: vertexResult.model,
      });
    }
  }

  return jsonResponse(
    {
      error: primaryResult.message,
      status: primaryResult.status,
      details: primaryResult.details,
    },
    primaryResult.status
  );
}

export function resetWorkerMemoryStoreForTest(): void {
  memoryUsers.clear();
}

export default {
  async fetch(request: Request, env: WorkerEnv = {}): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/generate' && request.method === 'POST') {
      return handleGenerate(request, env);
    }
    if (pathname === '/api/auth/signup' && request.method === 'POST') {
      return handleSignup(request, env);
    }
    if (pathname === '/api/auth/login' && request.method === 'POST') {
      return handleLogin(request, env);
    }
    if (pathname === '/api/admin/verify' && request.method === 'GET') {
      return handleAdminVerify(request, env);
    }
    if (pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({ status: 'ok', runtime: 'cloudflare-worker' });
    }
    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'API endpoint not found.' }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
