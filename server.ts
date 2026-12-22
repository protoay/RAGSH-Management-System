/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractThoughtSummary(steps: unknown[] | undefined): string {
  if (!Array.isArray(steps)) return '';
  const parts: string[] = [];
  for (const step of steps) {
    const s = step as { type?: string; summary?: Array<{ type?: string; text?: string }> };
    if (s?.type === 'thought' && Array.isArray(s.summary)) {
      const txt = s.summary
        .filter((c) => c?.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('');
      if (txt) parts.push(txt);
    }
  }
  return parts.join('\n');
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (/API_KEY_INVALID|403|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'API key error or permission denied. Please verify your API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'Quota exceeded for this model. Select a billing-enabled API key in Settings > Secrets to continue.',
    };
  }
  return { status: 500, message: raw };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: isProduction ? 'production' : 'development' });
  });

  // ---- Server-Side Role-Based Authentication (scrypt + HMAC-SHA256 Bearer Token) ----
  type ServerRole = 'admin' | 'teacher' | 'student' | 'accountant' | 'viewer';
  const VALID_ROLES: ServerRole[] = ['admin', 'teacher', 'student', 'accountant', 'viewer'];
  const ROLE_REDIRECTS: Record<ServerRole, string> = {
    admin: '/',
    teacher: '/teacher-dashboard',
    student: '/student-dashboard',
    accountant: '/fees',
    viewer: '/',
  };

  interface ServerAccount {
    id: string;
    username: string;
    fullName: string;
    role: ServerRole;
    studentId?: string;
    active: boolean;
    passwordHash: string;
    passwordSalt: string;
    createdAt: string;
  }

  const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
  const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
  const serverAccounts = new Map<string, ServerAccount>();

  const hashServerPassword = (password: string, existingSalt?: string) => {
    const salt = existingSalt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return { hash: derived, salt };
  };

  const verifyServerPassword = (password: string, salt: string, expectedHash: string): boolean => {
    const { hash } = hashServerPassword(password, salt);
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  };

  const signAuthToken = (acc: Pick<ServerAccount, 'id' | 'username' | 'fullName' | 'role' | 'studentId'>): string => {
    const payload = {
      sub: acc.id,
      username: acc.username,
      fullName: acc.fullName,
      role: acc.role,
      studentId: acc.studentId,
      exp: Date.now() + TOKEN_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  };

  const verifyAuthToken = (
    token: string
  ): { sub: string; username: string; fullName: string; role: ServerRole; studentId?: string; exp: number } | null => {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
      if (!VALID_ROLES.includes(payload.role)) return null;
      return payload;
    } catch {
      return null;
    }
  };

  const sanitizeAccount = (acc: ServerAccount) => ({
    id: acc.id,
    username: acc.username,
    fullName: acc.fullName,
    role: acc.role,
    studentId: acc.studentId,
    active: acc.active,
    createdAt: acc.createdAt,
  });

  const requireRole =
    (allowedRoles: ServerRole[]) =>
    (req: Request, res: Response, next: NextFunction): void => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const payload = token ? verifyAuthToken(token) : null;
      if (!payload) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!allowedRoles.includes(payload.role)) {
        res.status(403).json({ error: 'Forbidden: insufficient role permissions.' });
        return;
      }
      (req as Request & { authUser?: typeof payload }).authUser = payload;
      next();
    };

  const envAdminUsername = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD || '';
  const hasEnvAdmin = envAdminPassword.length > 0;

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const hasClaimedAdmin = Array.from(serverAccounts.values()).some((a) => a.role === 'admin' && a.active);
    res.json({
      hasServerAdmin: hasEnvAdmin || hasClaimedAdmin,
      envConfigured: hasEnvAdmin,
    });
  });

  // One-time bootstrap claim route: only active when ADMIN_PASSWORD is unset and no admin exists yet
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const hasClaimedAdmin = Array.from(serverAccounts.values()).some((a) => a.role === 'admin');
    if (hasEnvAdmin || hasClaimedAdmin) {
      res.status(409).json({ error: 'Server administrator account is already configured.' });
      return;
    }
    const username = String(req.body?.username || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || 'Administrator').trim();
    const password = String(req.body?.password || '');
    if (!username || password.length < 6) {
      res.status(400).json({ error: 'Username and password (min 6 characters) are required.' });
      return;
    }
    const { hash, salt } = hashServerPassword(password);
    const acc: ServerAccount = {
      id: crypto.randomUUID(),
      username,
      fullName,
      role: 'admin',
      active: true,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    serverAccounts.set(username, acc);
    const token = signAuthToken(acc);
    res.status(201).json({
      token,
      user: sanitizeAccount(acc),
      role: acc.role,
      redirectTo: ROLE_REDIRECTS[acc.role],
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    // Configured process.env admin credentials always take precedence
    if (hasEnvAdmin && username === envAdminUsername) {
      const expected = hashServerPassword(envAdminPassword);
      if (verifyServerPassword(password, expected.salt, expected.hash)) {
        const user = {
          id: 'env-admin',
          username: envAdminUsername,
          fullName: 'Administrator',
          role: 'admin' as ServerRole,
        };
        res.json({
          token: signAuthToken(user),
          user,
          role: user.role,
          redirectTo: ROLE_REDIRECTS.admin,
        });
        return;
      }
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const account = serverAccounts.get(username);
    if (!account || !account.active || !verifyServerPassword(password, account.passwordSalt, account.passwordHash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = signAuthToken(account);
    res.json({
      token,
      user: sanitizeAccount(account),
      role: account.role,
      redirectTo: ROLE_REDIRECTS[account.role],
    });
  });

  app.get('/api/auth/me', requireRole(VALID_ROLES), (req: Request, res: Response) => {
    const payload = (req as Request & { authUser?: ReturnType<typeof verifyAuthToken> }).authUser!;
    res.json({
      user: {
        id: payload.sub,
        username: payload.username,
        fullName: payload.fullName,
        role: payload.role,
        studentId: payload.studentId,
      },
      role: payload.role,
      redirectTo: ROLE_REDIRECTS[payload.role],
    });
  });

  app.get('/api/auth/users', requireRole(['admin']), (_req: Request, res: Response) => {
    res.json({ users: Array.from(serverAccounts.values()).map(sanitizeAccount) });
  });

  app.post('/api/auth/users', requireRole(['admin']), (req: Request, res: Response) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim();
    const password = String(req.body?.password || '');
    const roleRaw = String(req.body?.role || 'viewer').trim().toLowerCase();
    const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim() : undefined;

    if (!username || !fullName || password.length < 6) {
      res.status(400).json({ error: 'Username, fullName, and password (min 6 chars) are required.' });
      return;
    }
    if (!VALID_ROLES.includes(roleRaw as ServerRole)) {
      res.status(400).json({ error: `Invalid role. Allowed: ${VALID_ROLES.join(', ')}` });
      return;
    }
    const role = roleRaw as ServerRole;
    const { hash, salt } = hashServerPassword(password);
    const existing = serverAccounts.get(username);
    const acc: ServerAccount = {
      id: existing?.id || crypto.randomUUID(),
      username,
      fullName,
      role,
      studentId: role === 'student' ? studentId : undefined,
      active: req.body?.active !== false,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    serverAccounts.set(username, acc);
    res.status(existing ? 200 : 201).json({ user: sanitizeAccount(acc) });
  });

  // Deep Thinking analysis endpoint — gemini-4-carbon with thinking_level: "high" and NO max_output_tokens
  app.post('/api/ai/analyze', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';
      const language = req.body?.language === 'bn' ? 'Bengali' : 'English';

      if (!prompt || prompt.length > 8000) {
        res.status(400).json({ error: 'Please provide a valid prompt (up to 8,000 characters).' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-carbon',
        system_instruction: `You are an experienced school academic analyst and education advisor for Bangladesh secondary schools. Analyze the provided anonymized academic summaries carefully and respond clearly in ${language}. Provide concrete, actionable steps for teachers, students, and school administrators. Never invent missing statistics.`,
        input: context ? `Academic Context:\n${context}\n\nQuestion:\n${prompt}` : prompt,
        generation_config: {
          thinking_level: 'high',
        },
        store: false,
      });

      res.json({
        model: 'gemini-4-carbon',
        thinkingLevel: 'high',
        text: interaction.output_text ?? '',
        thoughtSummary: extractThoughtSummary(interaction.steps as unknown[] | undefined),
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Low-latency response endpoint — gemini-3.5-flash-lite
  app.post('/api/ai/quick', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const language = req.body?.language === 'bn' ? 'Bengali' : 'English';

      if (!prompt || prompt.length > 4000) {
        res.status(400).json({ error: 'Please provide a valid prompt (up to 4,000 characters).' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        system_instruction: `You are a concise, fast school administration assistant. Draft clear notices, remarks, SMS/parent messages, or quick workflow answers in ${language}. Keep replies brief and ready to copy.`,
        input: prompt,
        store: false,
      });

      res.json({
        model: 'gemini-3.5-flash-lite',
        text: interaction.output_text ?? '',
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Image generation endpoint — gemini-nano-banana-3 with explicit aspect ratio selector
  app.post('/api/ai/generate-image', async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const aspectRatio = String(req.body?.aspectRatio || '1:1');

      if (!prompt || prompt.length > 2000) {
        res.status(400).json({ error: 'Please provide a valid image prompt (up to 2,000 characters).' });
        return;
      }
      if (!ALLOWED_ASPECT_RATIOS.includes(aspectRatio as (typeof ALLOWED_ASPECT_RATIOS)[number])) {
        res.status(400).json({
          error: `Unsupported aspect ratio "${aspectRatio}". Allowed: ${ALLOWED_ASPECT_RATIOS.join(', ')}`,
        });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: prompt,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio as (typeof ALLOWED_ASPECT_RATIOS)[number],
          image_size: '1K',
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({ error: 'No image data returned by the model.' });
        return;
      }

      const mimeType = img.mime_type || 'image/png';
      res.json({
        model: 'gemini-nano-banana-3',
        aspectRatio,
        mimeType,
        imageDataUrl: `data:${mimeType};base64,${img.data}`,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`School Management System server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
