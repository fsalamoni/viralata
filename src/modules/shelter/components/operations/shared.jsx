/** Peças comuns às telas operacionais e financeiras do abrigo. */
import React from 'react';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

/** Executa a mutação e avisa o resultado; devolve o que ela devolveu (ou `true`), e `false` se falhou. */
export async function run(mutation, vars, success) {
  try {
    const result = await mutation.mutateAsync(vars);
    if (success) toast.success(success);
    return result || true;
  } catch (err) {
    toast.error(err?.code === 'permission-denied'
      ? 'Você não tem permissão para fazer isso.'
      : err?.message || 'Não foi possível salvar. Tente de novo.');
    return false;
  }
}

/** Carregando e falha. Falha nunca aparece como lista vazia. */
export function QueryState({ queries, what, children }) {
  if (queries.some((q) => q.isError)) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title={`Não foi possível carregar ${what}`}
        description="Verifique a conexão e tente de novo. Nada foi perdido."
        action={<Button onClick={() => queries.forEach((q) => q.refetch())}>Tentar de novo</Button>}
      />
    );
  }
  if (queries.some((q) => q.isLoading)) {
    return <div className="space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>;
  }
  return children();
}

export function Section({ title, description, action, children }) {
  return (
    <section className="arena-section-card rounded-2xl">
      <div className="arena-section-card-header">
        <div>
          <h2 className="arena-section-card-title">{title}</h2>
          {description && <p className="arena-section-card-description">{description}</p>}
        </div>
        {action}
      </div>
      <div className="arena-section-card-body p-4 sm:p-6">{children}</div>
    </section>
  );
}

export function Field({ id, label, hint, children }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Formulário em janela: título, campos e um botão. */
export function FormDialog({ title, description, submitLabel, pending, onSubmit, onClose, children }) {
  return (
    <Dialog open onOpenChange={(v) => !v && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-4">
          {children}
          <DialogFooter><Button type="submit" disabled={pending}>{pending ? 'Salvando…' : submitLabel}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** `options`: lista de [valor, rótulo]. Sem `Field` em volta, passe `label`. */
export function Choice({ id, label, value, onChange, options }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={label}><SelectValue placeholder="Escolha" /></SelectTrigger>
      <SelectContent>
        {options.map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
