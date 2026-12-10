import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  confirmSpotFree,
  createSpot,
  getActiveSpots,
  markSpotTaken,
  SpotError,
} from './src/db/spots.ts';
import { getContributorStats, getOrCreateUser } from './src/db/users.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type { WsMessage } from './src/types/parking.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

const createSpotSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  status: z.enum(['free_now', 'always_free']).default('free_now'),
  note: z.string().max(140).optional().default(''),
  addressLabel: z.string().max(160).optional().default(''),
});

const uuidParamSchema = z.string().uuid();

function extractSessionId(req: express.Request): string | null {
  const headerVal = req.headers['x-session-id'];
  const raw = Array.isArray(headerVal) ? headerVal[0] : headerVal;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || trimmed.length > 128) return null;
  return trimmed;
}

async function resolveOptionalUserId(req: AuthRequest): Promise<number | null> {
  if (!req.user) return null;
  const user = await getOrCreateUser(
    req.user.uid,
    req.user.email ?? '',
    req.user.name ?? null
  );
  return user?.id ?? null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url ?? '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      } else if (url.pathname === '/__vite_hmr') {
        // Handled by Vite's attached WebSocket listener
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  const broadcast = (message: WsMessage) => {
    const payload = JSON.stringify(message);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  wss.on('connection', async (ws) => {
    try {
      const spots = await getActiveSpots();
      if (ws.readyState === WebSocket.OPEN) {
        const initMsg: WsMessage = { type: 'spots:init', spots };
        ws.send(JSON.stringify(initMsg));
      }
    } catch (error) {
      console.error('WebSocket initial state sync failed:', error);
    }
  });

  // Periodic keep-alive ping
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.ping();
      }
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/spots', async (req, res) => {
    try {
      const minLat = req.query['minLat'] ? Number(req.query['minLat']) : undefined;
      const maxLat = req.query['maxLat'] ? Number(req.query['maxLat']) : undefined;
      const minLng = req.query['minLng'] ? Number(req.query['minLng']) : undefined;
      const maxLng = req.query['maxLng'] ? Number(req.query['maxLng']) : undefined;

      const hasBounds =
        minLat !== undefined &&
        maxLat !== undefined &&
        minLng !== undefined &&
        maxLng !== undefined &&
        [minLat, maxLat, minLng, maxLng].every(Number.isFinite);

      const spots = await getActiveSpots(
        hasBounds ? { minLat: minLat!, maxLat: maxLat!, minLng: minLng!, maxLng: maxLng! } : undefined
      );
      res.json({ spots });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch spots';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/spots', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = extractSessionId(req);
      if (!sessionId) {
        res.status(400).json({ error: 'Missing valid anonymous session token.' });
        return;
      }

      const parsed = createSpotSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid parking spot payload.' });
        return;
      }

      const userId = await resolveOptionalUserId(req);
      const spot = await createSpot({
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        status: parsed.data.status,
        note: parsed.data.note,
        addressLabel: parsed.data.addressLabel,
        sessionId,
        userId,
      });

      broadcast({ type: 'spot:created', spot });
      res.status(201).json({ spot });
    } catch (error: unknown) {
      if (error instanceof SpotError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to create spot';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/spots/:id/confirm', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = extractSessionId(req);
      if (!sessionId) {
        res.status(400).json({ error: 'Missing valid anonymous session token.' });
        return;
      }

      const idParsed = uuidParamSchema.safeParse(req.params['id']);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid parking spot ID.' });
        return;
      }

      const userId = await resolveOptionalUserId(req);
      const spot = await confirmSpotFree({
        spotId: idParsed.data,
        sessionId,
        userId,
      });

      broadcast({ type: 'spot:updated', spot });
      res.json({ spot });
    } catch (error: unknown) {
      if (error instanceof SpotError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to confirm spot';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/spots/:id/taken', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = extractSessionId(req);
      if (!sessionId) {
        res.status(400).json({ error: 'Missing valid anonymous session token.' });
        return;
      }

      const idParsed = uuidParamSchema.safeParse(req.params['id']);
      if (!idParsed.success) {
        res.status(400).json({ error: 'Invalid parking spot ID.' });
        return;
      }

      const userId = await resolveOptionalUserId(req);
      const spot = await markSpotTaken({
        spotId: idParsed.data,
        sessionId,
        userId,
      });

      broadcast({ type: 'spot:updated', spot });
      res.json({ spot });
    } catch (error: unknown) {
      if (error instanceof SpotError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to update spot';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = req.user!.name ?? null;
      const dbUser = await getOrCreateUser(uid, email, displayName);
      const stats = await getContributorStats(dbUser.id);
      res.json({
        email: dbUser.email,
        displayName: dbUser.displayName,
        ...stats,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to load profile';
      res.status(500).json({ error: message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env['DISABLE_HMR'] === 'true' ? false : { server, path: '/__vite_hmr' },
        ws: { server, path: '/__vite_hmr' },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CurbFree server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CurbFree server:', err);
  process.exit(1);
});
