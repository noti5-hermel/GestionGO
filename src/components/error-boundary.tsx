'use client';

import React from 'react';
import { reportClientError } from '@/components/error-reporter';

type ErrorBoundaryProps = {
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

/**
 * @file error-boundary.tsx
 * @description Captura errores de renderizado de React, los reporta a Telegram
 * y muestra una pantalla de recuperación en lugar de romper toda la app.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    reportClientError(
      error?.message || 'Error de renderizado',
      `${error?.stack || ''}\n${info?.componentStack || ''}`,
      { tipo: 'render', componente: info?.componentStack?.slice(0, 500) },
    );
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
          <h2 className="text-lg font-semibold">Ocurrió un error inesperado</h2>
          <p className="text-sm text-muted-foreground">
            El equipo fue notificado automáticamente. Puedes intentar continuar.
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
          >
            Reintentar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
