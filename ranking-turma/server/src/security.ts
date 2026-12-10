// ─────────────────────────────────────────────────────────────────────────────
// security.ts — Utilitários de segurança, autorização, headers e rate limiting
// ─────────────────────────────────────────────────────────────────────────────

import { timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Socket } from 'socket.io';

/**
 * Comparação de strings em tempo constante para tokens e chaves secretas.
 */
export function safeEqual(a: string | undefined | null, b: string | undefined | null): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Identifica endereços de loopback (localhost / 127.0.0.1 / ::1).
 */
export function isLocalAddress(ip?: string | null): boolean {
  if (!ip) return false;
  const normalized = ip.trim().toLowerCase();
  return (
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '::ffff:127.0.0.1' ||
    normalized === 'localhost'
  );
}

/**
 * Verifica se a requisição passou por um proxy/túnel (ex: Cloudflare Tunnel, ngrok, reverse proxy).
 * Impede que um aluno acessando via túnel (onde remoteAddress local é 127.0.0.1) seja tratado como localhost.
 */
export function isProxiedRequest(headers?: Record<string, string | string[] | undefined>): boolean {
  if (!headers) return false;
  if (
    headers['cf-connecting-ip'] ||
    headers['cf-ray'] ||
    headers['x-forwarded-for'] ||
    headers['x-forwarded-host'] ||
    headers['forwarded']
  ) {
    return true;
  }

  const hostHeader = typeof headers.host === 'string' ? headers.host.trim().toLowerCase() : '';
  if (hostHeader) {
    const hostname = hostHeader.startsWith('[')
      ? hostHeader.slice(1, hostHeader.indexOf(']'))
      : hostHeader.split(':')[0];
    if (hostname && !isLocalAddress(hostname)) {
      return true;
    }
  }

  return false;
}

/**
 * Extrai o IP real do cliente para rate limiting (respeitando CF-Connecting-IP / X-Forwarded-For).
 */
export function getRequestIp(req: Request): string {
  const cfIp = req.header('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const xff = req.header('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }

  return req.socket?.remoteAddress || req.ip || 'unknown';
}

/**
 * Extrai o IP real do cliente a partir de uma conexão Socket.IO (para rate limiting).
 */
export function getSocketIp(socket: Socket): string {
  const headers = socket.handshake?.headers;
  const cfIp = typeof headers?.['cf-connecting-ip'] === 'string' ? headers['cf-connecting-ip'].trim() : '';
  if (cfIp) return cfIp;

  const xff = typeof headers?.['x-forwarded-for'] === 'string' ? headers['x-forwarded-for'] : '';
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }

  return socket.conn?.remoteAddress || socket.handshake?.address || 'unknown';
}

function getConfiguredAdminKey(): string {
  return (process.env.ADMIN_ACCESS_KEY ?? '').trim();
}

function extractAdminTokenFromRequest(req: Request): string | undefined {
  const headerToken = req.header('x-admin-token');
  if (headerToken?.trim()) return headerToken.trim();

  const authHeader = req.header('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

function extractAdminTokenFromSocket(socket: Socket): string | undefined {
  const auth = socket.handshake?.auth as Record<string, unknown> | undefined;
  if (auth && typeof auth.adminToken === 'string' && auth.adminToken.trim()) {
    return auth.adminToken.trim();
  }
  const header = socket.handshake?.headers?.['x-admin-token'];
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }
  return undefined;
}

/**
 * Verifica se a requisição HTTP tem permissão administrativa (professor):
 * - Permitido automaticamente a partir de localhost (máquina do professor)
 * - Em dispositivos remotos na rede, exige ADMIN_ACCESS_KEY configurado e válido
 */
export function isAdminHttpRequest(req: Request): boolean {
  const configuredKey = getConfiguredAdminKey();
  const providedToken = extractAdminTokenFromRequest(req);

  if (configuredKey && safeEqual(providedToken, configuredKey)) {
    return true;
  }

  if (isProxiedRequest(req.headers)) {
    return false;
  }

  return isLocalAddress(req.socket?.remoteAddress || req.ip);
}

/**
 * Verifica se a conexão Socket.IO tem permissão administrativa (professor).
 */
export function isAdminSocket(socket: Socket): boolean {
  const configuredKey = getConfiguredAdminKey();
  const providedToken = extractAdminTokenFromSocket(socket);

  if (configuredKey && safeEqual(providedToken, configuredKey)) {
    return true;
  }

  if (isProxiedRequest(socket.handshake?.headers)) {
    return false;
  }

  return isLocalAddress(socket.conn?.remoteAddress || socket.handshake?.address);
}

/**
 * Middleware Express que bloqueia acesso não autorizado às rotas administrativas.
 */
export function requireAdminHttp(req: Request, res: Response, next: NextFunction): void {
  if (isAdminHttpRequest(req)) {
    next();
    return;
  }
  res.status(403).json({
    ok: false,
    error: 'Acesso restrito ao painel do professor.',
  });
}

/**
 * Middleware Express que adiciona cabeçalhos básicos de proteção HTTP.
 */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  next();
}

/**
 * Valida URLs de imagem aceitando apenas protocolos http:// e https://.
 * Bloqueia esquemas perigosos como javascript:, vbscript:, data:text/html, etc.
 */
export function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Rate limiter em memória por chave (ex: IP) com limpeza periódica para evitar vazamento de RAM.
 */
export function createRateLimiter(maxRequests: number, windowMs: number): {
  check: (key: string) => boolean;
} {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, windowMs));
  cleanup.unref();

  return {
    check(key: string): boolean {
      const now = Date.now();
      const entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      entry.count += 1;
      return entry.count <= maxRequests;
    },
  };
}
