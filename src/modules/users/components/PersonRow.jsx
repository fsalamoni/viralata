/**
 * Uma pessoa numa lista: a linha diz quem é e o essencial, e abre para mostrar
 * contato, detalhes e ações. Usar dentro de `<ul>`.
 */
import { ChevronDown, Mail, MessageCircle, Phone } from 'lucide-react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { buildWhatsAppUrl } from './WhatsAppLink';

export function PersonRow({ name, photoUrl, summary, badges, children }) {
  return (
    <li>
      <details className="group rounded-xl border border-border bg-card">
        <summary className="flex min-h-[3.5rem] cursor-pointer list-none items-center gap-3 rounded-xl p-3 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
          <UserAvatar name={name} photoUrl={photoUrl} size="md" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <strong className="text-sm font-semibold text-foreground">{name || 'Sem nome'}</strong>
              {badges}
            </span>
            {summary && <span className="mt-0.5 block text-xs text-muted-foreground">{summary}</span>}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 border-t border-border p-3 text-sm sm:p-4">{children}</div>
      </details>
    </li>
  );
}

const CONTACT = 'inline-flex min-h-[2.5rem] max-w-full items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary';

/** Falar com a pessoa em um toque. Sem contato nenhum, diz isso. */
export function ContactLinks({ phone, whatsapp = phone, email }) {
  const chat = buildWhatsAppUrl(whatsapp);
  const digits = String(phone || '').replace(/\D/g, '');
  if (!chat && !digits && !email) return <p className="text-xs text-muted-foreground">Sem telefone nem e-mail.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {chat && (
        <a className={CONTACT} href={chat} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
        </a>
      )}
      {digits && (
        <a className={CONTACT} href={`tel:${digits}`} aria-label={`Ligar para ${phone}`}>
          <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {phone}
        </a>
      )}
      {email && (
        <a className={CONTACT} href={`mailto:${email}`} aria-label={`Escrever para ${email}`}>
          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{email}</span>
        </a>
      )}
    </div>
  );
}
