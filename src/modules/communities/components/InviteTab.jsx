/** Convites da comunidade: o código que dá entrada direta e o link da página. */
import { Copy } from 'lucide-react';
import { SocialShare } from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/core/lib/useClipboard';
import { Section } from '@/modules/shelter/components/operations/shared';

export function InviteCode({ code }) {
  const { copy } = useClipboard();
  if (!code) return null;
  return (
    <Section title="Código de convite" description="Quem tem o código entra direto, em Meus acessos. O botão Compartilhar também serve de convite.">
      <div className="flex flex-wrap items-center gap-3">
        <code className="rounded-lg bg-muted px-3 py-2 text-base font-bold tracking-wider text-foreground">{code}</code>
        <Button variant="outline" onClick={() => copy(code, 'Código copiado.')}><Copy className="mr-1.5 h-4 w-4" aria-hidden="true" /> Copiar</Button>
      </div>
    </Section>
  );
}

export default function InviteTab({ community }) {
  return (
    <div className="space-y-6">
      <InviteCode code={community.invite_code} />
      <Section title="Link da página" description="Quem abre o link vê a comunidade e pode tocar em Participar.">
        <SocialShare path={`/comunidade/${community.id}`} title={community.name} text={`Participe da comunidade ${community.name} na Viralata.`} />
      </Section>
    </div>
  );
}
