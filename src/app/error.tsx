'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { reportClientError } from '@/components/error-reporter';

/**
 * @file error.tsx
 * @description Página de error para los segmentos de la app. Reporta el error a Telegram
 * y permite reintentar sin recargar toda la aplicación.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportClientError(
      error?.message || 'Error en la aplicación',
      `${error?.stack || ''}${error?.digest ? `\nDigest: ${error.digest}` : ''}`,
      { tipo: 'segment-error', digest: error?.digest },
    );
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-8 text-center">
      <h2 className="text-xl font-semibold">Algo salió mal</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Ocurrió un error inesperado. El equipo fue notificado automáticamente.
      </p>
      <Button onClick={() => reset()} className="mt-2">
        Reintentar
      </Button>
    </div>
  );
}
