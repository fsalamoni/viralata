/** Painel da administração por assunto (flag `admin_hub_v1`): busca, fila única e seções. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Search } from 'lucide-react';
import ManageBar from '@/components/nav/ManageBar';
import Seo from '@/components/Seo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VIEW_AS, setViewAs } from '@/core/lib/viewAs';
import { useFeatureFlags } from '@/core/lib/FeatureFlagsContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { AUDIT_ACTION_LABELS, formatAuditDate } from '@/core/services/auditService';
import { useAdminCommunities } from '@/modules/communities/hooks/useCommunities';
import { usePendingVerifications, useVerificationEnabled } from '@/modules/organizations/hooks/useVerification';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { ADMIN_SECTIONS, buildQueue, isOpen, searchAdmin } from '../domain/adminMap';
import { useAdminClubs, useAdminOverview, useAdminReports, useAdminUsers } from '../hooks/useAdmin';

const LIST = 'divide-y divide-border rounded-xl border border-border bg-card';
const QUEUE = 5;

export default function AdminHome() {
  const page = useArenaPageClasses('arena-page mx-auto max-w-5xl space-y-6 px-4 py-6 pb-12');
  const { flags } = useFeatureFlags();
  const [term, setTerm] = useState('');
  const overview = useAdminOverview();
  const searching = term.trim().length > 1;

  return (
    <div className={page} data-testid="admin-page">
      <Seo title="Administração" />
      <ManageBar of="da plataforma" role="Só a administração da Viralata vê estas telas" />
      <div className="space-y-3">
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">Administração</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search" value={term} onChange={(e) => setTerm(e.target.value)} className="h-12 pl-9"
            placeholder="Pessoa, abrigo, comunidade ou ajuste" aria-label="Buscar na administração"
          />
        </div>
      </div>

      {searching ? <Results term={term} flags={flags} /> : (
        <>
          <Queue />
          {ADMIN_SECTIONS.map(([title, about, links]) => (
            <section key={title} className="space-y-2">
              <div>
                <h2 className="font-bold text-foreground">{title}</h2>
                <p className="text-sm text-muted-foreground">{about}</p>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {links.filter((l) => isOpen(l, flags)).map(({ to, icon: Icon, label, hint, count }) => (
                  <li key={to}>
                    <Link to={to} className="flex h-full min-h-16 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50">
                      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-foreground">{label}</span>
                        <span className="block text-xs text-muted-foreground">{hint}</span>
                      </span>
                      {count && overview.data && <span className="text-sm font-bold tabular-nums text-foreground">{overview.data[count].toLocaleString('pt-BR')}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="space-y-2">
            <div>
              <h2 className="font-bold text-foreground">Ver o site como outra pessoa</h2>
              <p className="text-sm text-muted-foreground">Confira menus e telas de cada função, só nesta aba. Você volta quando quiser.</p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-3">
              {Object.entries(VIEW_AS).map(([key, { label, hint }]) => (
                <li key={key}>
                  <button type="button" onClick={() => setViewAs(key)} className="h-full min-h-16 w-full rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50">
                    <span className="block text-sm font-bold text-foreground">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {overview.data?.recent.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-foreground">Últimas ações</h2>
                <Link to="/admin/auditoria" className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4">Ver todas</Link>
              </div>
              <ul className={LIST}>
                {overview.data.recent.map((log) => (
                  <li key={log.id} className="px-4 py-2.5">
                    <p className="text-sm font-semibold text-foreground">{AUDIT_ACTION_LABELS[log.action] || log.action_label || log.action}</p>
                    <p className="text-xs text-muted-foreground">{log.actor_name || 'Sistema'} · {formatAuditDate(log.created_at, log.created_at_ms)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Queue() {
  const reports = useAdminReports();
  const clubs = useAdminClubs();
  const seals = usePendingVerifications();
  const sealsOn = useVerificationEnabled();
  const [all, setAll] = useState(false);
  return (
    <section aria-labelledby="admin-queue" className="space-y-2">
      <div>
        <h2 id="admin-queue" className="font-bold text-foreground">Para resolver</h2>
        <p className="text-sm text-muted-foreground">O que espera uma decisão sua, do mais antigo ao mais novo.</p>
      </div>
      <QueryState queries={[reports, clubs, ...(sealsOn ? [seals] : [])]} what="o que espera por você">
        {() => {
          const queue = buildQueue({ reports: reports.data, clubs: clubs.data, seals: sealsOn ? seals.data : [] });
          if (!queue.length) {
            return <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" /> Nada esperando por você.</p>;
          }
          return (
            <>
              <ul className={LIST}>
                {(all ? queue : queue.slice(0, QUEUE)).map((q) => <Item key={q.key} {...q} badge={q.kind} hint={q.detail} />)}
              </ul>
              {queue.length > QUEUE && !all && <Button variant="outline" onClick={() => setAll(true)}>Mostrar todos ({queue.length})</Button>}
            </>
          );
        }}
      </QueryState>
    </section>
  );
}

function Results({ term, flags }) {
  const users = useAdminUsers();
  const clubs = useAdminClubs();
  const communities = useAdminCommunities();
  return (
    <QueryState queries={[users, clubs, communities]} what="a busca">
      {() => {
        const groups = searchAdmin(term, { users: users.data, clubs: clubs.data, communities: communities.data, flags });
        if (!groups.length) return <p className="py-8 text-center text-sm text-muted-foreground" role="status">Nada encontrado para “{term.trim()}”.</p>;
        return (
          <div className="space-y-6">
            {groups.map(({ title, total, items }) => (
              <section key={title} className="space-y-2">
                <h2 className="font-bold text-foreground">{title} <span className="font-normal text-muted-foreground">({total})</span></h2>
                <ul className={LIST}>{items.map(({ key, ...item }) => <Item key={key} {...item} />)}</ul>
                {total > items.length && <p className="text-sm text-muted-foreground">Mostrando {items.length}. Escreva mais para achar o resto.</p>}
              </section>
            ))}
          </div>
        );
      }}
    </QueryState>
  );
}

function Item({ to, label, hint, badge }) {
  return (
    <li>
      <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-secondary/40">
        <span className="min-w-0 flex-1">
          {badge && <Badge variant="secondary" className="mb-1">{badge}</Badge>}
          <span className="block break-words text-sm font-semibold text-foreground">{label}</span>
          {hint && <span className="line-clamp-2 break-words text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}
