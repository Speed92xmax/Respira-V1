import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '256kb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface SourceLink {
  title: string;
  url: string;
}

const FOCUS_PROMPTS: Record<string, string> = {
  craving: 'Provide calm, concise, evidence-based guidance for neutralizing an acute nicotine craving.',
  health: 'Summarize verified clinical smoking cessation health recovery milestones with concrete timelines.',
  trigger: 'Provide practical, research-backed behavioral counter-routines for this smoking trigger.',
  science: 'Summarize up-to-date peer-reviewed or public health research on smoking cessation.',
};

function extractCitations(steps: unknown): SourceLink[] {
  const seen = new Set<string>();
  const sources: SourceLink[] = [];

  if (!Array.isArray(steps)) {
    return sources;
  }

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const typedStep = step as { type?: string; content?: unknown[] };
    if (typedStep.type !== 'model_output' || !Array.isArray(typedStep.content)) continue;

    for (const block of typedStep.content) {
      if (!block || typeof block !== 'object') continue;
      const typedBlock = block as { type?: string; annotations?: unknown[] };
      if (typedBlock.type !== 'text' || !Array.isArray(typedBlock.annotations)) continue;

      for (const ann of typedBlock.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const typedAnn = ann as { type?: string; url?: string; title?: string };
        if (typedAnn.type === 'url_citation' && typeof typedAnn.url === 'string') {
          const cleanUrl = typedAnn.url.trim();
          if (!/^https?:\/\//i.test(cleanUrl) || seen.has(cleanUrl)) continue;
          seen.add(cleanUrl);

          let fallbackTitle = 'Source';
          try {
            fallbackTitle = new URL(cleanUrl).hostname.replace(/^www\./, '');
          } catch {
            fallbackTitle = 'Clinical Source';
          }

          sources.push({
            title: (typedAnn.title || fallbackTitle).trim().slice(0, 140),
            url: cleanUrl.slice(0, 500),
          });
          if (sources.length >= 6) return sources;
        }
      }
    }
  }

  return sources;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/research', async (req, res) => {
  const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const rawFocus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : 'science';

  if (rawQuery.length < 3 || rawQuery.length > 240) {
    res.status(400).json({ error: 'Please enter a question between 3 and 240 characters.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Search grounding is unavailable right now because the Gemini API key is not configured.',
    });
    return;
  }

  const focusInstruction = FOCUS_PROMPTS[rawFocus] || FOCUS_PROMPTS.science;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: rawQuery,
      system_instruction: [
        'You are a calm, empathetic, evidence-based smoking cessation researcher for the Respira app.',
        focusInstruction,
        'Use Google Search grounding to cite accurate, up-to-date clinical or public health facts (CDC, WHO, NHS, Cochrane, peer-reviewed studies).',
        'Keep the answer clear, scannable, and under 160 words: 1 short opening insight sentence, then 3 crisp actionable takeaways separated by blank lines. Do not use guilt-based language or medical diagnosis.',
        'Plain text with clean line breaks only (no markdown headings or tables).',
      ].join(' '),
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const answer = (interaction.output_text ?? '').trim();
    const sources = extractCitations(interaction.steps);

    if (!answer) {
      res.status(502).json({
        error: 'Received an empty response from the research service. Please try rephrasing your question.',
      });
      return;
    }

    res.json({ answer, sources });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to fetch grounded research right now.';
    console.error('Gemini research error:', message);
    const status = message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: ['.trycloudflare.com'],
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Respira server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
