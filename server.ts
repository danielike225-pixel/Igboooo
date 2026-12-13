import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCodeStore, hashAccessCode, normalizeAccessCode } from './server/codeStore.ts';
import { VALID_CODE_HASHES } from './server/validCodeHashes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const validHashes = new Set<string>(VALID_CODE_HASHES);
if (process.env.TEST_ACCESS_CODE) {
  validHashes.add(hashAccessCode(normalizeAccessCode(process.env.TEST_ACCESS_CODE)));
}

const codeStore = createCodeStore({
  validHashes,
  storagePath: path.join(__dirname, '.data', 'redeemed-codes.json'),
});

function extractBearerToken(req: express.Request): string | null {
  const auth = req.header('authorization');
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.post('/api/codes/redeem', (req, res) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const result = codeStore.redeem(rawCode);

    if (result.status === 'invalid') {
      res.status(400).json({
        ok: false,
        reason: 'invalid',
        error: 'Invalid access code. Please check your code and try again.',
      });
      return;
    }

    if (result.status === 'already_used') {
      res.status(409).json({
        ok: false,
        reason: 'already_used',
        error: 'This code has already been used for a printed or exported pass and cannot be used again.',
      });
      return;
    }

    res.status(200).json({
      ok: true,
      token: result.token,
    });
  });

  app.post('/api/codes/consume', (req, res) => {
    const token = extractBearerToken(req);
    const result = codeStore.consumeToken(token);
    if (!result.ok) {
      res.status(401).json({
        ok: false,
        error: 'Your unlock session expired or was already consumed. Enter an access code to continue.',
      });
      return;
    }
    res.status(200).json({ ok: true, consumed: true });
  });

  app.get('/api/codes/session', (req, res) => {
    const token = extractBearerToken(req);
    res.status(200).json({
      valid: codeStore.verifyToken(token),
    });
  });

  app.post('/api/codes/lock', (req, res) => {
    const token = extractBearerToken(req);
    codeStore.revokeToken(token);
    res.status(200).json({ ok: true });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
