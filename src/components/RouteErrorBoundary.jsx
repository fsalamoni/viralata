import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { recordClientError } from '@/core/services/observabilityService';
import { captureError } from '@/core/services/errorTracker';
import { isChunkLoadError } from '@/core/lib/chunkError';
import { nukeAllCaches } from '@core/pwa/cleanupStaleCaches';

/**
 * Isola UMA tela dentro do Layout: o erro vira um cartão no lugar do conteúdo
 * e a navegação continua de pé. O `ErrorBoundary` global envolve o Layout, então
 * sozinho ele tirava também o menu. Trocar de rota limpa o erro.
 *
 * Aba aberta durante um deploy pede um chunk que não existe mais: aí a saída é
 * recarregar, não tentar de novo. Portado de fsalamoni/pickleball.
 */
export default class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    const meta = { source: 'RouteErrorBoundary', info, fatal: false };
    recordClientError(error, meta);
    captureError(error, meta);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.path !== this.props.path) this.retry();
  }

  retry = () => this.setState({ error: null });

  reload = async () => {
    await nukeAllCaches();
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const stale = isChunkLoadError(error);
    return (
      <div className="mx-auto max-w-2xl px-5 py-10">
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-border bg-card p-6">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-foreground">
              {stale ? 'Uma versão nova foi publicada' : 'Esta parte da tela falhou'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {stale
                ? 'Esta aba está com a versão anterior. Recarregue para continuar.'
                : 'O resto da plataforma continua funcionando. Tente de novo ou use o menu para sair daqui.'}
            </p>
            {import.meta.env.DEV && (
              <pre className="mt-3 max-h-40 overflow-auto rounded bg-secondary p-2 text-xs">{String(error?.message || error)}</pre>
            )}
            <Button className="mt-4" size="sm" onClick={stale ? this.reload : this.retry}>
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {stale ? 'Recarregar' : 'Tentar de novo'}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
