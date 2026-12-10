// ─────────────────────────────────────────────────────────────────────────────
// index.ts — Ponto de entrada do servidor Express + Socket.IO
// Porta: 3001
// ─────────────────────────────────────────────────────────────────────────────

import 'dotenv/config';
import { existsSync } from 'fs';
import { createServer } from 'http';
import { networkInterfaces } from 'os';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { createSocketServer, getPublicUrl, isAllowedOrigin } from './socket.js';
import { getFirebaseStatus, initFirebase } from './storage/firebase.js';
import {
  createRateLimiter,
  getRequestIp,
  requireAdminHttp,
  securityHeadersMiddleware,
} from './security.js';
import {
  getStateSnapshot,
  initStateStore,
  saveState,
  seedStateIfEmpty,
} from './storage/stateStore.js';
import {
  getQuizzesSnapshot,
  importQuizzes,
  initQuizStore,
  removeQuiz,
  upsertQuiz,
} from './storage/quizStore.js';
import {
  addHistoryEntry,
  deleteHistoryEntry,
  initHistoryStore,
  listHistory,
} from './storage/historyStore.js';

const PORT = Number(process.env.PORT ?? 3001);
const app = express();

// ─── Detecção de IP na rede local (para QR Code em celulares) ─────────────────

interface NetworkAddress {
  address: string;
  interfaceName: string;
  isVirtual: boolean;
}

const VIRTUAL_IFACE_RE = /(vethernet|wsl|hyper-v|virtualbox|vmware|docker|vbox|loopback|tailscale|zerotier|hamachi|nordlynx|wireguard|cloudflare|warp|openvpn|vpn|tun|tap|br-)/i;

function isVirtualOrNonLan(name: string, address: string): boolean {
  if (VIRTUAL_IFACE_RE.test(name)) return true;
  // APIPA link-local (169.254.x.x) ou VirtualBox Host-Only padrão (192.168.56.x)
  if (address.startsWith('169.254.')) return true;
  if (address.startsWith('192.168.56.')) return true;
  return false;
}

function scoreAddress(entry: NetworkAddress): number {
  let score = 0;
  if (!entry.isVirtual) score += 100;
  if (entry.address.startsWith('192.168.')) score += 40;
  else if (entry.address.startsWith('10.')) score += 30;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(entry.address)) score += 20;
  if (/(wi-?fi|wlan|wireless)/i.test(entry.interfaceName)) score += 25;
  else if (/(ethernet|eth|en0|enp)/i.test(entry.interfaceName)) score += 15;
  return score;
}

export function getLanAddresses(): { primaryIp: string | null; addresses: NetworkAddress[] } {
  const ifaces = networkInterfaces();
  const seen = new Set<string>();
  const addresses: NetworkAddress[] = [];

  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (seen.has(info.address)) continue;
      seen.add(info.address);
      addresses.push({
        address: info.address,
        interfaceName: name,
        isVirtual: isVirtualOrNonLan(name, info.address),
      });
    }
  }

  addresses.sort((a, b) => scoreAddress(b) - scoreAddress(a));

  return {
    primaryIp: addresses[0]?.address ?? null,
    addresses,
  };
}

// ─── Middleware ───────────────────────────────────────────────────────────────

app.disable('x-powered-by');
app.use(securityHeadersMiddleware);

app.use(cors({
  origin: (origin, cb) => {
    cb(null, isAllowedOrigin(origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
}));

app.use(express.json({ limit: '2mb' }));

const apiRateLimiter = createRateLimiter(120, 60 * 1000);
app.use('/api', (req, res, next) => {
  if (!apiRateLimiter.check(getRequestIp(req))) {
    res.status(429).json({ ok: false, error: 'Muitas requisições. Aguarde um momento.' });
    return;
  }
  next();
});

// ─── HTTP + Socket.IO ─────────────────────────────────────────────────────────

const httpServer = createServer(app);
const io = createSocketServer(httpServer);

// ─── Rotas HTTP ───────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  const firebase = getFirebaseStatus();
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    storage: firebase.storage,
    firebase: {
      enabled: firebase.enabled,
      driver: firebase.driver,
      projectId: firebase.projectId,
    },
  });
});

app.get('/api/network-info', (_req, res) => {
  res.json({
    ...getLanAddresses(),
    publicUrl: getPublicUrl(),
  });
});

app.get('/api/state', (_req, res) => {
  const snapshot = getStateSnapshot();
  res.json({ ok: true, state: snapshot.state, hasPersistedData: snapshot.hasPersistedData });
});

app.put('/api/state', requireAdminHttp, async (req, res) => {
  const result = await saveState(req.body?.state ?? req.body);
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  io.emit('state:updated', { state: result.state });
  res.json({ ok: true, state: result.state });
});

app.post('/api/state/seed', requireAdminHttp, async (req, res) => {
  const result = await seedStateIfEmpty(req.body?.state ?? req.body);
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  if (result.seeded) {
    io.emit('state:updated', { state: result.state });
  }
  res.json({ ok: true, state: result.state, seeded: result.seeded });
});

// ─── Rotas HTTP: Questionários ────────────────────────────────────────────────

app.get('/api/quizzes', requireAdminHttp, (_req, res) => {
  const snap = getQuizzesSnapshot();
  res.json({ ok: true, quizzes: snap.quizzes, revision: snap.revision });
});

app.put('/api/quizzes/:id', requireAdminHttp, async (req, res) => {
  const payload = { ...(req.body?.quiz ?? req.body), id: req.params.id };
  const result = await upsertQuiz(payload);
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  io.emit('quizzes:updated', { quizzes: result.quizzes, revision: result.revision });
  res.json({ ok: true, quiz: result.quiz, quizzes: result.quizzes, revision: result.revision });
});

app.delete('/api/quizzes/:id', requireAdminHttp, async (req, res) => {
  const result = await removeQuiz(String(req.params.id));
  if (!result.ok) {
    res.status(404).json({ ok: false, error: result.error });
    return;
  }
  io.emit('quizzes:updated', { quizzes: result.quizzes, revision: result.revision });
  res.json({ ok: true, quizzes: result.quizzes, revision: result.revision });
});

app.post('/api/quizzes/import', requireAdminHttp, async (req, res) => {
  const raw = Array.isArray(req.body?.quizzes)
    ? req.body.quizzes
    : Array.isArray(req.body)
      ? req.body
      : req.body?.quiz
        ? [req.body.quiz]
        : [req.body];
  const result = await importQuizzes(raw);
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  io.emit('quizzes:updated', { quizzes: result.quizzes, revision: result.revision });
  res.json({
    ok: true,
    importedCount: result.importedCount,
    quizzes: result.quizzes,
    revision: result.revision,
  });
});

// ─── Rotas HTTP: Histórico de Relatórios da Turma ─────────────────────────────

app.get('/api/history', requireAdminHttp, (req, res) => {
  const classId = typeof req.query.classId === 'string' ? req.query.classId : undefined;
  res.json({ ok: true, entries: listHistory(classId) });
});

app.post('/api/history', requireAdminHttp, async (req, res) => {
  const { classId, className, appliedPointsToRanking, report } = req.body ?? {};
  const result = await addHistoryEntry({ classId, className, appliedPointsToRanking, report });
  if (!result.ok) {
    res.status(400).json({ ok: false, error: result.error });
    return;
  }
  res.json({ ok: true, entry: result.entry });
});

app.delete('/api/history/:id', requireAdminHttp, async (req, res) => {
  const deleted = await deleteHistoryEntry(String(req.params.id));
  if (!deleted) {
    res.status(404).json({ ok: false, error: 'Registro não encontrado.' });
    return;
  }
  res.json({ ok: true });
});

// ─── Frontend estático (quando compilado em ranking-turma/dist) ───────────────
// Permite servir app + API + Socket.IO em uma única porta (ideal para túnel público ou deploy)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FRONTEND_DIST_DIR = resolve(__dirname, '../..', 'dist');
const FRONTEND_INDEX_HTML = resolve(FRONTEND_DIST_DIR, 'index.html');

if (existsSync(FRONTEND_INDEX_HTML)) {
  app.use(express.static(FRONTEND_DIST_DIR));
  app.get(/^\/(?!api\/|socket\.io\/|health$).*/, (_req, res) => {
    res.sendFile(FRONTEND_INDEX_HTML);
  });
}

async function bootstrap(): Promise<void> {
  const fbStatus = await initFirebase();
  await Promise.all([initStateStore(), initQuizStore(), initHistoryStore()]);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Servidor rodando em http://0.0.0.0:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/health`);
    console.log(
      `   Banco de dados: ${
        fbStatus.enabled
          ? `Cloud Firestore (projeto: ${fbStatus.projectId})`
          : `JSON local (fallback — projeto Firebase configurado: ${fbStatus.projectId})`
      }`
    );
    console.log(`   Socket.IO pronto para conexões\n`);
  });
}

bootstrap().catch((err) => {
  console.error('❌ Erro fatal ao iniciar o servidor:', err);
  process.exit(1);
});

