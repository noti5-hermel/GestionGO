'use client';

import { useEffect } from 'react';

/**
 * @file error-reporter.tsx
 * @description Captura errores del navegador (window.onerror, promesas rechazadas)
 * y los envía a `/api/errors/telegram`, que los reenvía al chat configurado.
 *
 * El token de Telegram nunca se expone al cliente.
 */

const DEDUP_WINDOW_MS = 10_000;
const recentMessages = new Map<string, number>();

function shouldSend(key: string): boolean {
  const now = Date.now();
  for (const [existingKey, timestamp] of recentMessages) {
    if (now - timestamp > DEDUP_WINDOW_MS) recentMessages.delete(existingKey);
  }
  if (recentMessages.has(key)) return false;
  recentMessages.set(key, now);
  return true;
}

/** Lee un subconjunto seguro de la sesión local para adjuntarlo al reporte. */
function getSessionContext(): Record<string, unknown> | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    const raw = localStorage.getItem('user-session');
    if (!raw) return undefined;
    const session = JSON.parse(raw);
    return {
      usuario: {
        id: session?.id ?? null,
        nombre: session?.name ?? null,
        rol: session?.role ?? null,
      },
    };
  } catch {
    return undefined;
  }
}

/**
 * Envía un error del cliente al endpoint interno de Telegram.
 * Se puede llamar manualmente desde un catch para reportar errores controlados.
 */
export function reportClientError(message: string, stack?: string, context?: Record<string, unknown>): void {
  const safeMessage = (message || '').trim();
  if (!safeMessage) return;
  if (!shouldSend(`${safeMessage}|${stack?.slice(0, 120) ?? ''}`)) return;

  try {
    const payload = JSON.stringify({
      message: safeMessage,
      stack,
      source: 'client',
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      context: { ...getSessionContext(), ...(context || {}) },
    });

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(
        '/api/errors/telegram',
        new Blob([payload], { type: 'application/json' }),
      );
    } else {
      fetch('/api/errors/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {
        // silencioso: no romper la app por fallar el reporte
      });
    }
  } catch {
    // silencioso
  }
}

export function ErrorReporter() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const error = event.error instanceof Error ? event.error : undefined;
      reportClientError(event.message || error?.message || 'Error desconocido', error?.stack);
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = typeof reason === 'string'
        ? reason
        : reason?.message || 'Promesa rechazada sin detalle';
      const stack = reason instanceof Error ? reason.stack : undefined;
      reportClientError(message, stack);
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);

  return null;
}
