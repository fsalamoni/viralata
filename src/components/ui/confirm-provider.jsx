import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';

/**
 * Provider imperativo de confirmação (TASK-213).
 *
 * Substitui `window.confirm()` (bloqueante, sem estilo, invisível a
 * screen readers custom) por um `ConfirmDialog` shadcn acessível:
 *
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title: 'Excluir pet?', destructive: true }))) return;
 *
 * A promise resolve `true` no confirmar e `false` no cancelar/fechar.
 * Com `input: 'Motivo'`, o diálogo pede um texto (3 caracteres ou mais) e a
 * promise resolve o texto digitado:
 *
 *   const reason = await confirm({ title: 'Cancelar vitrine?', input: 'Motivo' });
 *   if (!reason) return;
 *
 * Fora do provider (ex.: teste unitário sem wrapper), cai no fallback
 * `window.confirm` para nunca quebrar o fluxo.
 */
const ConfirmContext = createContext(null);

const MIN_INPUT = 3;

/** Sem o provider montado: usa os diálogos do navegador. */
function nativeConfirm({ title, description, input } = {}) {
  const text = [title, description].filter(Boolean).join('\n');
  if (!input) return window.confirm(text);
  const typed = (window.prompt(`${text}\n${input}:`) || '').trim();
  return typed.length >= MIN_INPUT && typed;
}

// Registro module-level para a API imperativa `confirmDialog()` —
// permite usar o diálogo em handlers sem plumbing de hook por
// componente. O provider registra sua função no mount.
let globalConfirm = null;

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null); // { title, description, confirmLabel, destructive, input }
  const [typed, setTyped] = useState('');
  const resolverRef = useRef(null);

  const confirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      // Se já existe um diálogo pendente, resolve-o como cancelado.
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setTyped('');
      setState({ destructive: true, ...options });
    });
  }, []);

  const settle = useCallback((value) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setState(null);
  }, []);

  React.useEffect(() => {
    globalConfirm = confirm;
    return () => { if (globalConfirm === confirm) globalConfirm = null; };
  }, [confirm]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        open={Boolean(state)}
        onOpenChange={(open) => { if (!open) settle(false); }}
        title={state?.title || 'Confirmar ação'}
        description={state?.description}
        confirmLabel={state?.confirmLabel || 'Confirmar'}
        cancelLabel={state?.cancelLabel || 'Cancelar'}
        destructive={state?.destructive ?? true}
        confirmDisabled={Boolean(state?.input) && typed.trim().length < MIN_INPUT}
        onConfirm={() => settle(state?.input ? typed.trim() : true)}
      >
        {state?.input && (
          <label className="block space-y-1.5 text-sm font-medium text-foreground">
            {state.input}
            <Textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={3} maxLength={500} />
          </label>
        )}
      </ConfirmDialog>
    </ConfirmContext.Provider>
  );
}

/**
 * API imperativa: `await confirmDialog({ title, description, ... })`.
 * Usável em qualquer handler (sem hook). Fallback para `window.confirm`
 * quando o provider não está montado (ex.: testes unitários).
 */
export function confirmDialog(options = {}) {
  if (globalConfirm) return globalConfirm(options);
  return Promise.resolve(nativeConfirm(options));
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (ctx) return ctx;
  // Fallback: mantém comportamento antigo se o provider não estiver montado.
  return async (options) => nativeConfirm(options);
}
