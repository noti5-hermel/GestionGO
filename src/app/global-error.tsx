'use client';

import { useEffect } from 'react';

/**
 * @file global-error.tsx
 * @description Error boundary global de Next.js. Se muestra cuando falla el layout raíz
 * y reporta el error al endpoint de Telegram.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    try {
      const payload = JSON.stringify({
        message: error?.message || 'Error global de la aplicación',
        stack: `${error?.stack || ''}${error?.digest ? `\nDigest: ${error.digest}` : ''}`,
        source: 'client',
        url: typeof window !== 'undefined' ? window.location.href : undefined,
        context: { tipo: 'global-error', digest: error?.digest },
      });

      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon('/api/errors/telegram', new Blob([payload], { type: 'application/json' }));
      } else {
        fetch('/api/errors/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // silencioso
    }
  }, [error]);

  return (
    <html lang="es">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 32, textAlign: 'center' }}>
        <h2 style={{ fontSize: 20, marginBottom: 8 }}>Ocurrió un error inesperado</h2>
        <p style={{ color: '#666', fontSize: 14 }}>
          El equipo fue notificado automáticamente.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{ marginTop: 16, padding: '8px 14px', borderRadius: 6, border: '1px solid #ccc', cursor: 'pointer' }}
        >
          Reintentar
        </button>
      </body>
    </html>
  );
}
