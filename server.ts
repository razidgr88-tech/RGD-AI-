import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  buildStudioGeminiRequest,
  extractGoogleApiError,
} from './src/utils/geminiPrompt.ts';
import type { StudioLength, StudioTone, StudioTool } from './src/types/rgd.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Fallback salted scrypt & SHA-256 digests for backend-only admin verification when Secrets are unset
const ADMIN_EMAIL_SHA256 = '1f1f941aadecfad4301183e840e0a25e3922417afda5603ae63833cecc4f9e42';
const ADMIN_PASS_SALT = '8aa253cbba0b241bcb02356cc7ad822c';
const ADMIN_PASS_SCRYPT_HEX =
  '07d2c1406da27d6c378bb77c8ab63ee80d21f3cc7ccb50d2974fd4a252a920510f123eec764c8760c67a1a0a542ae1cdb1aa83a1a9bb6988d98324d8cdc91e37';

const USERS_STORE_PATH = path.resolve(__dirname, '.rgd-users.json');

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

function getEnvSecret(keys: string[]): string {
  for (const key of keys) {
    const raw = (process.env[key] || '')
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .trim();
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

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function timingSafeUtf8Equal(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a, 'utf8').digest('hex');
  const bHash = crypto.createHash('sha256').update(b, 'utf8').digest('hex');
  return timingSafeHexEqual(aHash, bHash);
}

function isAdminEmail(normalizedEmail: string): boolean {
  const secretEmail = getEnvSecret(['ADMIN_EMAIL', 'ADMIN_GMAIL']).toLowerCase();
  if (secretEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(secretEmail)) {
    return timingSafeUtf8Equal(normalizedEmail, secretEmail);
  }
  const incomingHash = crypto.createHash('sha256').update(normalizedEmail).digest('hex');
  return timingSafeHexEqual(incomingHash, ADMIN_EMAIL_SHA256);
}

function verifyAdminPassword(password: string): boolean {
  const secretPass = getEnvSecret(['ADMIN_PASSWORD', 'ADMIN_PASSCODE', 'ADMIN_PASS']);
  if (secretPass && !/^(my_|your_|change_me|placeholder)/i.test(secretPass)) {
    return timingSafeUtf8Equal(password, secretPass);
  }
  const derivedHex = crypto.scryptSync(password, ADMIN_PASS_SALT, 64).toString('hex');
  return timingSafeHexEqual(derivedHex, ADMIN_PASS_SCRYPT_HEX);
}

function loadUsersStore(): Map<string, StoredUserAccount> {
  const map = new Map<string, StoredUserAccount>();
  try {
    if (!fs.existsSync(USERS_STORE_PATH)) return map;
    const raw = fs.readFileSync(USERS_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return map;
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.email === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.passwordHash === 'string'
      ) {
        map.set(item.email.toLowerCase(), item as StoredUserAccount);
      }
    }
  } catch {
    // Fallback cleanly to empty in-memory store if file is unreadable
  }
  return map;
}

function saveUsersStore(map: Map<string, StoredUserAccount>): void {
  try {
    const data = JSON.stringify(Array.from(map.values()), null, 2);
    fs.writeFileSync(USERS_STORE_PATH, data, 'utf8');
  } catch {
    // Ignore disk write failures in read-only environments; memory map stays active
  }
}

function hashUserPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!timingSafeUtf8Equal(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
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

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const usersStore = loadUsersStore();

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const body = req.body as
      | { name?: unknown; company?: unknown; email?: unknown; password?: unknown }
      | undefined;

    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';
    const rawCompany = typeof body?.company === 'string' ? body.company.trim() : '';
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const rawPassword = typeof body?.password === 'string' ? body.password.trim() : '';

    if (rawName.length < 2) {
      res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
      return;
    }

    const normalizedEmail = rawEmail.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    if (isAdminEmail(normalizedEmail)) {
      res.status(403).json({
        error: 'This email address is reserved. Please switch to the Sign In tab instead.',
      });
      return;
    }

    if (usersStore.has(normalizedEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
        code: 'ACCOUNT_EXISTS',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const account: StoredUserAccount = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      email: normalizedEmail,
      name: rawName,
      company: rawCompany || `${rawName.split(/\s+/)[0]}'s Workspace`,
      salt,
      passwordHash: hashUserPassword(rawPassword, salt),
      createdAt: new Date().toISOString(),
    };

    usersStore.set(normalizedEmail, account);
    saveUsersStore(usersStore);

    const token = signSessionToken({
      sub: normalizedEmail,
      role: 'user',
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({
      role: 'user',
      email: account.email,
      name: account.name,
      company: account.company,
      isNewUser: true,
      token,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { email?: unknown; password?: unknown; portal?: unknown } | undefined;
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';
    const portal = body?.portal === 'admin' ? 'admin' : 'public';

    const normalizedEmail = rawEmail.trim().toLowerCase();
    const cleanPassword = rawPassword.trim();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!cleanPassword) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    if (portal === 'admin') {
      if (!isAdminEmail(normalizedEmail) || !verifyAdminPassword(cleanPassword)) {
        res.status(401).json({ error: 'Invalid administrator email or password.' });
        return;
      }

      const token = signSessionToken({
        sub: normalizedEmail,
        role: 'admin',
        exp: Date.now() + TOKEN_TTL_MS,
      });

      res.json({
        role: 'admin',
        email: normalizedEmail,
        name: 'System Administrator',
        token,
      });
      return;
    }

    if (isAdminEmail(normalizedEmail)) {
      if (!verifyAdminPassword(cleanPassword)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signSessionToken({
        sub: normalizedEmail,
        role: 'admin',
        exp: Date.now() + TOKEN_TTL_MS,
      });

      res.json({
        role: 'admin',
        email: normalizedEmail,
        name: 'System Administrator',
        token,
      });
      return;
    }

    const userRecord = usersStore.get(normalizedEmail);
    if (!userRecord) {
      res.status(401).json({
        error: 'No account found for this email. Switch to Create Account to sign up.',
        code: 'ACCOUNT_NOT_FOUND',
      });
      return;
    }

    const incomingHash = hashUserPassword(cleanPassword, userRecord.salt);
    if (!timingSafeHexEqual(incomingHash, userRecord.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      sub: normalizedEmail,
      role: 'user',
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({
      role: 'user',
      email: userRecord.email,
      name: userRecord.name,
      company: userRecord.company,
      token,
    });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    if (session.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    res.json({ authorized: true, email: session.sub, role: session.role });
  });

  app.post('/api/generate', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Prompt brief cannot be empty.' });
      return;
    }

    const apiKey = getEnvSecret([
      'GEMINI_API_KEY',
      'GOOGLE_API_KEY',
      'GOOGLE_GENAI_API_KEY',
      'GEMINI_KEY',
    ]);
    if (!apiKey) {
      res.status(503).json({
        error: 'AI service key (GEMINI_API_KEY) is not configured on the server.',
      });
      return;
    }

    const tool = (typeof body?.tool === 'string' ? body.tool : 'Landing Page Copy') as StudioTool;
    const model = typeof body?.model === 'string' ? body.model : 'RGD-Ultra v4';
    const tone = (typeof body?.tone === 'string' ? body.tone : 'Professional') as StudioTone;
    const length = (typeof body?.length === 'string' ? body.length : 'Standard') as StudioLength;
    const temperature = typeof body?.temperature === 'number' ? body.temperature : 0.6;
    const brandVoice = typeof body?.brandVoice === 'string' ? body.brandVoice : undefined;
    const userRole = typeof body?.userRole === 'string' ? body.userRole : undefined;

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

    const runExpressAttempt = async (vertexai: boolean, models: string[]) => {
      const ai = new GoogleGenAI({
        apiKey,
        ...(vertexai ? { vertexai: true } : {}),
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      let lastFailure: { status: number; message: string; details?: unknown } = {
        status: 502,
        message: 'Unable to reach Gemini generation service.',
      };

      for (const geminiModel of models) {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: geminiModel,
              contents: built.userPrompt,
              config: {
                systemInstruction: built.systemInstruction,
                temperature: built.temperature,
              },
            });

            const text = (response.text ?? '').trim();
            if (!text) {
              return {
                ok: false as const,
                status: 502,
                message: 'Gemini returned an empty response. Please refine your prompt and retry.',
              };
            }

            const tokensUsed =
              typeof response.usageMetadata?.totalTokenCount === 'number'
                ? response.usageMetadata.totalTokenCount
                : Math.max(1, Math.ceil(text.length / 4));

            return {
              ok: true as const,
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

            if (extracted.status === 404 && geminiModel !== models[models.length - 1]) {
              break;
            }
            if ((extracted.status === 429 || extracted.status >= 500) && attempt === 0) {
              await new Promise((resolve) => setTimeout(resolve, 400));
              continue;
            }
            return {
              ok: false as const,
              status: extracted.status,
              message: extracted.message,
              details: extracted.details,
            };
          }
        }
      }

      return {
        ok: false as const,
        status: lastFailure.status,
        message: lastFailure.message,
        details: lastFailure.details,
      };
    };

    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];
    const primaryResult = await runExpressAttempt(false, candidateModels);
    if (primaryResult.ok) {
      res.json({
        text: primaryResult.text,
        tokensUsed: primaryResult.tokensUsed,
        model: primaryResult.model,
      });
      return;
    }

    if (
      apiKey.startsWith('AQ.') &&
      (primaryResult.status === 400 || primaryResult.status === 401 || primaryResult.status === 403)
    ) {
      const vertexResult = await runExpressAttempt(true, ['gemini-2.5-flash', 'gemini-3.5-flash-lite']);
      if (vertexResult.ok) {
        res.json({
          text: vertexResult.text,
          tokensUsed: vertexResult.tokensUsed,
          model: vertexResult.model,
        });
        return;
      }
    }

    res.status(primaryResult.status).json({
      error: primaryResult.message,
      status: primaryResult.status,
      details: primaryResult.details,
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RGD AI server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
