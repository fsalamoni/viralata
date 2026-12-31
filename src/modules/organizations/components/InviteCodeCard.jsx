/** Convite por link: quem abre entra na equipe sem precisar de aprovação. */
import { toast } from 'sonner';
import { Copy, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { useClipboard } from '@/core/lib/useClipboard';
import { useClubInviteCode, useRegenerateInviteCode } from '@/modules/organizations/hooks/useClubs';

export default function InviteCodeCard({ club }) {
  const { copy } = useClipboard();
  const { data: code, isLoading, isError } = useClubInviteCode(club.id);
  const regenerate = useRegenerateInviteCode(club.id);
  const url = `${window.location.origin}/entrar/abrigo?codigo=${code}`;

  const generate = async () => {
    if (code && !(await confirmDialog({
      title: 'Trocar o convite?',
      description: 'O link e o código atuais deixam de funcionar.',
      confirmLabel: 'Trocar',
    }))) return;
    try {
      await regenerate.mutateAsync();
      toast.success(code ? 'Convite trocado.' : 'Convite criado.');
    } catch {
      toast.error('Não foi possível criar o convite. Tente de novo.');
    }
  };
  // Fechar a janela de compartilhar também rejeita a promise: não é erro.
  const share = () => navigator.share({ title: club.name, text: `Venha para a equipe de ${club.name} na Viralata:`, url }).catch(() => {});

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h2 className="arena-section-card-title">Chamar pelo link</h2>
        <p className="arena-section-card-description">Quem abre o link entra na equipe na hora. Depois você diz o que a pessoa pode fazer.</p>
      </div>
      <div className="arena-section-card-body space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {isError && <p className="text-sm text-destructive">Não foi possível carregar o convite. Recarregue a página.</p>}
        {!isLoading && !isError && !code && (
          <Button onClick={generate} disabled={regenerate.isPending}>Criar convite</Button>
        )}
        {code && (
          <>
            <div className="flex flex-wrap gap-2">
              {navigator.share && (
                <Button onClick={share}><Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Enviar convite</Button>
              )}
              <Button variant={navigator.share ? 'outline' : 'default'} onClick={() => copy(url, 'Link copiado.')}>
                <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" /> Copiar link
              </Button>
              <Button variant="ghost" onClick={generate} disabled={regenerate.isPending}>
                <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" /> Trocar
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Para ditar por telefone, o código é <strong className="tracking-widest text-foreground">{code}</strong>.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
