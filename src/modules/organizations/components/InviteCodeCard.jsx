import React, { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useClipboard } from '@/core/lib/useClipboard';
import { useClubInviteCode, useRegenerateInviteCode } from '@/modules/organizations/hooks/useClubs';

/** Código de convite do abrigo: gerar, copiar e trocar. */
export default function InviteCodeCard({ club }) {
  const { copy, copied } = useClipboard();
  const { data: code, isLoading, isError } = useClubInviteCode(club.id);
  const regenerate = useRegenerateInviteCode(club.id);
  const [confirmRegen, setConfirmRegen] = useState(false);

  const handleRegenerate = async () => {
    try {
      const next = await regenerate.mutateAsync();
      toast.success(`Novo código gerado: ${next}`);
      setConfirmRegen(false);
    } catch (err) {
      toast.error(err?.code === 'permission-denied'
        ? 'Só um administrador pode gerar o código.'
        : 'Não foi possível gerar novo código.');
    }
  };

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <div>
          <h3 className="arena-section-card-title">Código de convite</h3>
          <p className="arena-section-card-description">Quem tem este código entra na equipe sem precisar de aprovação.</p>
        </div>
      </div>
      <div className="arena-section-card-body space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Carregando código...</p>}
        {isError && <p className="text-sm text-destructive">Não foi possível carregar o código. Recarregue a página.</p>}
        {!isLoading && !isError && !code && (
          <>
            <p className="text-sm text-muted-foreground">
              Nenhum código ativo. Remover um membro desativa o código, e os antigos, de 6 caracteres, não valem mais.
            </p>
            <Button size="sm" onClick={handleRegenerate} disabled={regenerate.isPending}>
              <RefreshCw className="mr-1.5 h-4 w-4" /> Gerar código
            </Button>
          </>
        )}
        {code && (
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-md border border-primary/10 bg-secondary/40 px-4 py-2 text-lg font-bold tracking-[0.25em] text-foreground">
              {code}
            </code>
            <Button variant="outline" size="sm" onClick={() => copy(code, 'Código copiado!')}>
              {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />} Copiar
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmRegen(true)} disabled={regenerate.isPending}>
              <RefreshCw className="mr-1.5 h-4 w-4" /> Gerar novo
            </Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmRegen}
        onOpenChange={setConfirmRegen}
        title="Gerar novo código"
        description="O código atual deixará de funcionar. Deseja continuar?"
        confirmLabel="Gerar novo"
        loading={regenerate.isPending}
        onConfirm={handleRegenerate}
      />
    </section>
  );
}
