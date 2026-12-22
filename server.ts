import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, geminiConfigured: Boolean(ai) });
});

// Server-side Gemini Interactions API endpoint for AI Deletion Request Generator
app.post('/api/ai/deletion-request', async (req, res) => {
  try {
    const {
      photoId,
      shortCode,
      fingerprintId,
      senderName,
      receiverName,
      targetPlatform,
      provider,
      matchScore,
      sourceApp,
    } = req.body ?? {};

    if (!shortCode || !fingerprintId || !senderName) {
      return res.status(400).json({ error: 'Missing required photo metadata.' });
    }

    const platform = String(targetPlatform || sourceApp || 'your platform').slice(0, 80);
    const chosenProvider = provider === 'chatgpt' ? 'chatgpt' : 'gemini';

    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Secrets or .env.',
      });
    }

    const toneInstruction =
      chosenProvider === 'gemini'
        ? 'Write a concise, firm, privacy-first photo deletion and takedown notice suitable for sending to a messaging recipient or platform abuse team (Google Photos / Drive / Gmail / social app). Include the exact Photo ID and Fingerprint ID for forensic verification. Keep it to 3-5 clear sentences, plain text only, ready to copy and send.'
        : 'Write a structured, direct takedown request in the style of a standard DMCA/privacy removal notice. Mention the unauthorized copy match percentage, Photo ID, and Fingerprint ID. Keep it under 90 words, plain text only, ready to copy and send.';

    const prompt = [
      `Sender / Owner: ${String(senderName).slice(0, 80)}`,
      `Recipient: ${String(receiverName || 'Recipient').slice(0, 80)}`,
      `Photo ID: ${String(shortCode).slice(0, 16)} (Record ${String(photoId || '').slice(0, 40)})`,
      `Tamper-Proof Fingerprint ID: ${String(fingerprintId).slice(0, 32)}`,
      `Target App / Platform: ${platform}`,
      `Visual Match Confidence: ${Number(matchScore ?? 90)}%`,
      `Draft the deletion request message now.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: toneInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const message = interaction.output_text?.trim();
    if (!message) {
      return res.status(502).json({ error: 'Model returned an empty response.' });
    }

    return res.json({ message, provider: chosenProvider });
  } catch (err) {
    console.error('Gemini deletion-request error:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate deletion request.';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IdentityShield AI running on http://localhost:${PORT}`);
  });
}

startServer();
