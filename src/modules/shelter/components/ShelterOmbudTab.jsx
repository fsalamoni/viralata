/** Engajamento › Ouvidoria: ler e responder o que chegou. Só a administração do abrigo. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareWarning } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/textarea';
import { OMBUD_KIND_LABELS, OMBUD_STATUS_LABELS, sortOmbud } from '../domain/operational/ombud';
import { useAnswerOmbud, useOmbudReports } from '../hooks/useOmbud';
import {
  Field, FormDialog, QueryState, Section, run,
} from './operations/shared';

function ReplyDialog({ clubId, report, onClose }) {
  const answer = useAnswerOmbud(clubId);
  const [reply, setReply] = useState(report.reply || '');
  return (
    <FormDialog
      title={report.reply ? 'Corrigir resposta' : 'Responder'}
      description="Quem enviou lê a resposta com o protocolo."
      submitLabel="Enviar resposta"
      pending={answer.isPending}
      onClose={onClose}
      onSubmit={async () => { if (await run(answer, { id: report.id, reply }, 'Resposta enviada.')) onClose(); }}
    >
      <Field id="ombud-reply" label="Resposta">
        <Textarea id="ombud-reply" required rows={6} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />
      </Field>
    </FormDialog>
  );
}

export default function ShelterOmbudTab({ clubId }) {
  const reports = useOmbudReports(clubId);
  const answer = useAnswerOmbud(clubId);
  const [replying, setReplying] = useState(null);

  return (
    <Section
      title="Ouvidoria"
      description="Mensagens do público, da equipe e de voluntários. Só a administração lê."
      action={<Button asChild size="sm" variant="outline"><Link to={`/organizacoes/${clubId}/ouvidoria`}>Ver página pública</Link></Button>}
    >
      <QueryState queries={[reports]} what="a ouvidoria">
        {() => (reports.data.length === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title="Nenhuma mensagem"
            description="O link da ouvidoria fica no fim da aba Sobre da página do abrigo."
          />
        ) : (
          <ul className="space-y-3">
            {sortOmbud(reports.data).map((r) => (
              <li key={r.id} className="space-y-3 rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant={r.status === 'closed' ? 'outline' : 'default'}>{OMBUD_STATUS_LABELS[r.status]}</Badge>
                  <strong className="text-foreground">{OMBUD_KIND_LABELS[r.kind]}</strong>
                  {new Date(r.created_at_ms).toLocaleDateString('pt-BR')}
                </div>
                <p className="whitespace-pre-line break-words text-sm text-foreground">{r.body}</p>
                <p className="break-words text-sm text-muted-foreground">
                  {r.contact_name ? `De: ${[r.contact_name, r.contact].filter(Boolean).join(', ')}` : 'Anônima'}
                </p>
                {r.reply && (
                  <p className="whitespace-pre-line break-words rounded-xl bg-muted px-3 py-2 text-sm text-foreground">{r.reply}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant={r.reply ? 'outline' : 'default'} onClick={() => setReplying(r)}>
                    {r.reply ? 'Corrigir resposta' : 'Responder'}
                  </Button>
                  {r.status === 'new' && (
                    <Button size="sm" variant="outline" disabled={answer.isPending} onClick={() => run(answer, { id: r.id, reply: null }, 'Marcada como em análise.')}>
                      Marcar em análise
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ))}
      </QueryState>
      {replying && <ReplyDialog clubId={clubId} report={replying} onClose={() => setReplying(null)} />}
    </Section>
  );
}
