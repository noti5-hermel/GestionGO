/**
 * @file instrumentation.ts
 * @description Hook de Next.js para capturar errores de servidor (render, route handlers,
 * server actions y middleware) y enviarlos al chat de Telegram.
 *
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation
 */

export async function onRequestError(
  err: unknown,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
  context: {
    routerKind: 'Pages Router' | 'App Router';
    routePath: string;
    routeType: 'render' | 'route' | 'action' | 'middleware';
    renderSource?: 'react-server-components' | 'react-server-components-payload' | 'server-rendering';
    revalidateReason?: 'on-demand' | 'stale' | undefined;
  },
): Promise<void> {
  try {
    const { sendTelegramError } = await import('@/lib/telegram');
    const error = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Error desconocido');

    const headerValue = (name: string): string | undefined => {
      const raw = request.headers[name];
      if (Array.isArray(raw)) return raw[0];
      return raw;
    };
    const proto = headerValue('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
    const host = headerValue('x-forwarded-host')?.split(',')[0]?.trim() || headerValue('host');
    const url = host ? `${proto}://${host}${request.path}` : `${request.method} ${request.path}`;

    await sendTelegramError({
      message: error.message,
      stack: error.stack,
      source: 'server',
      url,
      context: {
        routerKind: context?.routerKind,
        routePath: context?.routePath,
        routeType: context?.routeType,
        renderSource: context?.renderSource,
      },
    });
  } catch {
    // Nunca romper la petición por fallar el reporte.
  }
}
