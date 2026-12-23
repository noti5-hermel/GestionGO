/**
 * @file telegram.ts
 * @description Envío de notificaciones de error a un chat de Telegram.
 *
 * CONFIGURACIÓN (archivo `.env` / `.env.local` o variables del hosting):
 *   TELEGRAM_BOT_TOKEN=123456:ABC...
 *   TELEGRAM_CHAT_ID=-1001234567890
 *   TELEGRAM_ERRORS_ENABLED=true          # opcional, por defecto true
 *   TELEGRAM_APP_NAME=GestionGO           # opcional, nombre mostrado en el mensaje
 *
 * Si mañana cambia el desarrollador o el bot, solo se editan esas variables:
 * no hay que tocar el código.
 *
 * Este módulo es SOLO de servidor: el token nunca debe llegar al navegador.
 */

export type TelegramErrorPayload = {
  message: string;
  stack?: string;
  source?: 'client' | 'server';
  level?: 'error' | 'warning';
  url?: string;
  userAgent?: string;
  context?: Record<string, unknown>;
};

type TelegramResult = {
  ok: boolean;
  skipped?: 'disabled' | 'not-configured' | 'duplicate';
  error?: string;
};

const DEDUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutos
const recentHashes = new Map<string, number>();

function hashPayload(payload: TelegramErrorPayload): string {
  const base = `${payload.message}|${payload.source ?? ''}|${payload.url ?? ''}|${payload.stack?.slice(0, 200) ?? ''}`;
  let hash = 0;
  for (let i = 0; i < base.length; i++) {
    hash = (hash * 31 + base.charCodeAt(i)) | 0;
  }
  return String(hash);
}

/** Devuelve true si el error ya se envió recientemente (evita spam). */
function isDuplicate(hash: string): boolean {
  const now = Date.now();
  for (const [key, timestamp] of recentHashes) {
    if (now - timestamp > DEDUP_WINDOW_MS) recentHashes.delete(key);
  }
  if (recentHashes.has(hash)) return true;
  recentHashes.set(hash, now);
  return false;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function truncate(value: string | undefined, max: number): string {
  if (!value) return '';
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

/** Fecha legible en español, p. ej. "15 dic 2026, 10:00:00". */
function formatDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
      .format(date)
      .replace(/\./g, '');
  } catch {
    return date.toISOString();
  }
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

/**
 * Envía un error al chat de Telegram configurado.
 * No lanza excepciones: devuelve el resultado para que el llamador decida.
 */
export async function sendTelegramError(payload: TelegramErrorPayload): Promise<TelegramResult> {
  const enabled = process.env.TELEGRAM_ERRORS_ENABLED !== 'false';
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const appName = process.env.TELEGRAM_APP_NAME || 'GestionGO';
  const environment = process.env.NODE_ENV || 'development';

  if (!enabled) return { ok: false, skipped: 'disabled' };
  if (!token || !chatId) return { ok: false, skipped: 'not-configured' };

  const hash = hashPayload(payload);
  if (isDuplicate(hash)) return { ok: false, skipped: 'duplicate' };

  const icon = payload.level === 'warning' ? '⚠️' : '🚨';
  const originLabel = payload.source === 'server' ? 'Server' : 'Client';

  const header = [
    `${icon} <b>${escapeHtml(appName.toUpperCase())} | REPORTE DE ERROR</b>`,
    '━━━━━━━━━━━━━━━━━━',
    `<b>Entorno:</b> ${escapeHtml(environment)}`,
    `<b>Origen:</b> ${escapeHtml(originLabel)}`,
    `<b>Fecha:</b> ${escapeHtml(formatDate(new Date()))}`,
    `<b>Ruta:</b> ${escapeHtml(truncate(payload.url, 400) || 'N/D')}`,
  ].join('\n');

  const detail = [
    '',
    '<b>Detalle del incidente:</b>',
    `<pre>${escapeHtml(truncate(payload.message, 1200))}</pre>`,
    '<i>Usa el código con precaución.</i>',
  ].join('\n');

  // Bloque colapsable con el stack (se expande al tocarlo).
  const stackBlock = payload.stack
    ? `\n\n<b>Traza técnica (Stack):</b>\n<blockquote expandable>${escapeHtml(truncate(payload.stack, 1800))}</blockquote>`
    : '';

  // Bloque colapsable con contexto adicional (sesión/usuario, navegador, etc.).
  const contextData: Record<string, unknown> = {
    ...(payload.context || {}),
    ...(payload.userAgent ? { navegador: payload.userAgent } : {}),
  };
  const contextBlock = Object.keys(contextData).length > 0
    ? `\n\n<b>Contexto adicional:</b>\n<blockquote expandable>${escapeHtml(truncate(JSON.stringify(contextData, null, 2), 900))}</blockquote>`
    : '';

  const text = truncate(header + detail + stackBlock + contextBlock, 4000);

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const body = await response.text();
      return { ok: false, error: `Telegram ${response.status}: ${truncate(body, 300)}` };
    }
    return { ok: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error de red al enviar a Telegram';
    return { ok: false, error: message };
  }
}

/**
 * Helper para reportar errores de servidor sin bloquear la respuesta.
 * Ejemplo:
 *   try { ... } catch (e) { reportServerError(e, { ruta: '/api/x' }); }
 */
export function reportServerError(error: unknown, context?: Record<string, unknown>): void {
  const err = error instanceof Error
    ? error
    : new Error(typeof error === 'string' ? error : 'Error desconocido');

  void sendTelegramError({
    message: err.message,
    stack: err.stack,
    source: 'server',
    context,
  }).catch(() => {
    // silencioso: no romper la app por fallar Telegram
  });
}
