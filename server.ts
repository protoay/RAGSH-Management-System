/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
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
