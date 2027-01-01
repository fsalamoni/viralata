/** Admin › Acessos com justificativa: cada entrada em abrigo, comunidade ou perfil de outra pessoa (flag `admin_entry_v1`). */
import { Link } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { EmptyState } from '@/components/ui/empty-state';
import { KeyRound } from 'lucide-react';
import { useAdminEntryEnabled, useEntryLogs } from '@/core/hooks/useAdminEntry';
import { ENTRY_MINUTES, ENTRY_REASONS, minutesLeft } from '@/core/services/adminEntryService';
import { formatAuditDate } from '@/core/services/auditService';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import AdminPage from '../components/AdminPage';

const KIND = { club: ['Abrigo', 'organizacoes'], community: ['Comunidade', 'comunidades'], user: ['Pessoa', 'usuarios'] };

function howItEnded(log) {
  if (log.ended_at) return `Encerrado em ${formatAuditDate(log.ended_at)}`;
  return minutesLeft(log) ? 'Aberto agora' : `Venceu depois de ${ENTRY_MINUTES} minutos`;
}

/** @param {{ kind?: string, id?: string }} props com eles, só as entradas daquele lugar ou pessoa. */
export function EntryLogList({ kind, id }) {
  const query = useEntryLogs();
  return (
    <QueryState queries={[query]} what="os acessos">
      {() => {
        const logs = (query.data || []).filter((l) => !id || (l.target_kind === kind && l.target_id === id));
        if (!logs.length) {
          return id
            ? <p className="text-sm text-muted-foreground">A administração nunca entrou aqui.</p>
            : <EmptyState icon={KeyRound} title="Nenhum acesso registrado" description="Quando você entrar em um abrigo, comunidade ou perfil pela ficha, o motivo aparece aqui." />;
        }
        return (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {logs.map((log) => {
              const [label, path] = KIND[log.target_kind];
              return (
                <li key={log.id} className="space-y-1 px-4 py-3 text-sm">
                  {!id && (
                    <p className="text-foreground">
                      {label}: <Link to={`/admin/${path}/${log.target_id}`} className="font-bold underline underline-offset-4">{log.target_name || 'Sem nome'}</Link>
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-foreground"><strong>{ENTRY_REASONS[log.reason_category]}.</strong> {log.reason_text}</p>
                  <p className="text-xs text-muted-foreground">{[log.admin_name, formatAuditDate(log.started_at), howItEnded(log)].filter(Boolean).join(' · ')}</p>
                </li>
              );
            })}
          </ul>
        );
      }}
    </QueryState>
  );
}

export default function AdminEntries() {
  if (!useAdminEntryEnabled()) return <FlagOff to="/admin" />;
  return (
    <AdminPage title="Acessos com justificativa" description="Cada vez que a administração entrou em um abrigo, comunidade ou perfil que não é dela, e por quê. Este registro não pode ser mudado nem apagado.">
      <EntryLogList />
    </AdminPage>
  );
}
