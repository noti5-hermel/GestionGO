import { NextRequest, NextResponse } from 'next/server';
import { sendTelegramError } from '@/lib/telegram';

/**
 * @file /api/errors/telegram/route.ts
 * @description Recibe errores del cliente (navegador) y los reenvía al chat de Telegram.
 * El token vive solo en el servidor, nunca se expone al navegador.
 */

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 20;

// Rate limit en memoria (por instancia). Suficiente para evitar spam básico.
const ipHits = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

/** Comprueba que la petición venga del mismo sitio (best-effort detrás de proxies). */
function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true; // p. ej. sendBeacon o navegación directa

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const candidates = new Set<string>();
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = req.headers.get('host');
  if (forwardedHost) candidates.add(forwardedHost);
  if (host) candidates.add(host);

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (configuredUrl) {
    try {
      candidates.add(new URL(configuredUrl).host);
    } catch {
      // ignorar URL inválida
    }
  }

  return candidates.size === 0 || candidates.has(originHost);
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: 'Origen no permitido' }, { status: 403 });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (isRateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Demasiados errores' }, { status: 429 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: 'Payload demasiado grande' }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw || '{}');
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido' }, { status: 400 });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return NextResponse.json({ ok: false, error: 'Mensaje requerido' }, { status: 400 });
  }

  const result = await sendTelegramError({
    message,
    stack: typeof body.stack === 'string' ? body.stack : undefined,
    source: body.source === 'server' ? 'server' : 'client',
    level: body.level === 'warning' ? 'warning' : 'error',
    url: typeof body.url === 'string' ? body.url : undefined,
    userAgent: req.headers.get('user-agent') ?? undefined,
  });

  if (!result.ok && result.error) {
    console.error('[telegram] No se pudo enviar la notificación:', result.error);
  }

  return NextResponse.json({ ok: result.ok, skipped: result.skipped });
}
