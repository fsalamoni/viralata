/** Administração: o que espera resposta, os atalhos e as últimas ações. */
import { Link } from 'react-router-dom';
import {
  AlertTriangle, BarChart3, Bell, Building2, CheckCircle2, ChevronRight, Database, Megaphone, PawPrint,
  ScrollText, SlidersHorizontal, ToggleRight, Users, UsersRound,
} from 'lucide-react';
import ManageBar from '@/components/nav/ManageBar';
import PageHero from '@/components/PageHero';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { AUDIT_ACTION_LABELS, formatAuditDate } from '@/core/services/auditService';
import { plural } from '@/core/utils/plural';
import { usePendingVerifications, useVerificationEnabled } from '@/modules/organizations/hooks/useVerification';
import { useAdminOverview } from '../hooks/useAdmin';
import AdminHome from './AdminHome';

const GROUPS = [
  ['Dia a dia', [
    { to: '/admin/denuncias', icon: AlertTriangle, label: 'Denúncias', hint: 'Maus-tratos e conteúdo impróprio' },
    { to: '/admin/usuarios', icon: Users, label: 'Usuários', hint: 'Contas, suspensões e administradores', count: 'users' },
    { to: '/admin/pets', icon: PawPrint, label: 'Pets', hint: 'Todos os anúncios', count: 'pets' },
    { to: '/admin/organizacoes', icon: Building2, label: 'Abrigos', hint: 'Lista pública, destaques e selo', count: 'clubs' },
    { to: '/admin/comunidades', icon: UsersRound, label: 'Comunidades', hint: 'Criar, editar e destacar' },
  ]],
  ['Comunicação', [
    { to: '/admin/notificacoes', icon: Bell, label: 'Avisos', hint: 'Escrever para todos ou para um grupo' },
    { to: '/admin/parceiros', icon: Megaphone, label: 'Parceiros', hint: 'Quem anuncia e os banners' },
  ]],
  ['Plataforma', [
    { to: '/admin/metricas', icon: BarChart3, label: 'Números', hint: 'Adoções, contas e denúncias por mês' },
    { to: '/admin/auditoria', icon: ScrollText, label: 'Histórico de ações', hint: 'Quem fez o quê, e quando' },
    { to: '/admin/flags', icon: ToggleRight, label: 'Recursos', hint: 'Ligar e desligar novidades' },
    { to: '/admin/configuracoes', icon: SlidersHorizontal, label: 'Configurações', hint: 'Textos e limites' },
    { to: '/admin/mock-data', icon: Database, label: 'Dados de demonstração', hint: 'Colocar e tirar exemplos', flag: true },
  ]],
];

export default function AdminDashboard() {
  return useFeatureFlag(FEATURE_FLAG.ADMIN_HUB_V1) ? <AdminHome /> : <ClassicDashboard />;
}

function ClassicDashboard() {
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-5xl space-y-6 px-4 py-6 pb-12');
  const { data: overview, isLoading, isError, refetch } = useAdminOverview();
  const sealsOn = useVerificationEnabled();
  const { data: seals = [] } = usePendingVerifications();
  const demoOn = useFeatureFlag(FEATURE_FLAG.MOCK_DATA_PANEL);

  const pending = overview ? [
    [overview.reports, 'denúncia para analisar', 'denúncias para analisar', '/admin/denuncias'],
    [overview.clubsInReview, 'abrigo em revisão', 'abrigos em revisão', '/admin/organizacoes?situacao=review'],
    [sealsOn ? seals.length : 0, 'pedido de selo verificado', 'pedidos de selo verificado', '/admin/organizacoes'],
  ].filter(([total]) => total > 0) : [];

  return (
    <div className={wrapperClass} data-testid="admin-page">
      <ManageBar of="da plataforma" role="Só a administração da Viralata vê estas telas" />
      <PageHero title="Administração" />

      <section aria-labelledby="admin-pending" className="space-y-2">
        <h2 id="admin-pending" className="font-bold text-foreground">Para resolver</h2>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {isError && <button type="button" className="text-sm text-primary underline" onClick={() => refetch()}>Não carregou. Tentar de novo</button>}
        {overview && pending.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" /> Nada esperando por você.</p>
        )}
        {pending.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-primary/40 bg-card">
            {pending.map(([total, one, many, to]) => (
              <li key={one}>
                <Link to={to} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/40">
                  {plural(total, one, many)}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {GROUPS.map(([title, links]) => (
        <section key={title} className="space-y-2">
          <h2 className="font-bold text-foreground">{title}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {links.filter((l) => !l.flag || demoOn).map(({ to, icon: Icon, label, hint, count }) => (
              <li key={to}>
                <Link to={to} className="flex h-full items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/50">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-foreground">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  {count && overview && <span className="text-sm font-bold tabular-nums text-foreground">{overview[count].toLocaleString('pt-BR')}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {overview?.recent.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-foreground">Últimas ações</h2>
            <Link to="/admin/auditoria" className="text-sm text-primary underline underline-offset-4">Ver todas</Link>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {overview.recent.map((log) => (
              <li key={log.id} className="px-4 py-2.5">
                <p className="text-sm font-semibold text-foreground">{AUDIT_ACTION_LABELS[log.action] || log.action_label || log.action}</p>
                <p className="text-xs text-muted-foreground">{log.actor_name || 'Sistema'} · {formatAuditDate(log.created_at, log.created_at_ms)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
