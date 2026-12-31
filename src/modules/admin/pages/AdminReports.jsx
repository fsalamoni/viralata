/** Admin › Denúncias: maus-tratos e conteúdo denunciado pelo público. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Skeleton } from '@/components/ui/skeleton';
import { formatAuditDate } from '@/core/services/auditService';
import { useAdminReports, useAdminReportStatus } from '../hooks/useAdmin';
import AdminPage from '../components/AdminPage';

const STATUS = {
  pending: { label: 'Para analisar', one: 'Para analisar', variant: 'destructive', empty: 'Nenhuma denúncia para analisar.' },
  resolved: { label: 'Resolvidas', one: 'Resolvida', variant: 'default', empty: 'Nenhuma denúncia resolvida ainda.' },
  dismissed: { label: 'Arquivadas', one: 'Arquivada', variant: 'secondary', empty: 'Nenhuma denúncia arquivada.' },
};
const ACTIONS = {
  pending: [['resolved', 'Marcar como resolvida', 'default'], ['dismissed', 'Arquivar sem providência', 'outline']],
  resolved: [['pending', 'Reabrir', 'outline']],
  dismissed: [['pending', 'Reabrir', 'outline']],
};
const DONE = { resolved: 'Denúncia resolvida.', dismissed: 'Denúncia arquivada.', pending: 'Denúncia reaberta.' };
const CONTENT_LABEL = { pet: 'Anúncio de', post: 'Publicação de', topic: 'Tópico de', comment: 'Comentário de' };

/** Endereço do conteúdo denunciado. O caminho vem de quem denunciou: só aceita rota interna. */
function contentPath({ type, target_id: id, target_path: path }) {
  if (type === 'pet') return `/pets/${id}`;
  return /^\/(?!\/)/.test(path || '') ? path : null;
}

export default function AdminReports() {
  const { data: reports = [], isLoading, isError, refetch } = useAdminReports();
  const change = useAdminReportStatus();
  const [filter, setFilter] = useState('pending');
  const found = reports.filter((r) => r.status === filter);

  async function handleChange(id, status) {
    try {
      await change.mutateAsync({ id, status });
      toast.success(DONE[status]);
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    }
  }

  return (
    <AdminPage title="Denúncias" description="Maus-tratos, anúncios e publicações denunciados. Só a administração vê.">
      <FilterChipsRow
        field="reports" value={filter} onChange={setFilter} ariaLabel="Mostrar"
        options={Object.entries(STATUS).map(([value, { label }]) => ({ value, label: `${label} (${reports.filter((r) => r.status === value).length})` }))}
      />
      {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{STATUS[filter].empty}</p>}
      <ul className="space-y-3">
        {found.map((r) => <Report key={r.id} report={r} saving={change.isPending} onChange={handleChange} />)}
      </ul>
    </AdminPage>
  );
}

function Report({ report, saving, onChange }) {
  const path = contentPath(report);
  const hasMap = report.latitude && report.longitude;
  return (
    <li className="space-y-2 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{formatAuditDate(report.created_at)}{report.reporter_name && ` · enviada por ${report.reporter_name}`}</span>
        <Badge variant={STATUS[report.status].variant}>{STATUS[report.status].one}</Badge>
      </div>
      {CONTENT_LABEL[report.type] && (
        <p className="text-sm font-semibold">
          {CONTENT_LABEL[report.type]} {report.target_name || 'sem nome'}
          {path && <Link to={path} className="ml-2 font-normal text-primary underline">Abrir</Link>}
        </p>
      )}
      {report.excerpt && <blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3 text-sm text-muted-foreground">{report.excerpt}</blockquote>}
      <p className="whitespace-pre-wrap break-words text-sm">{report.description}</p>
      {(report.address || hasMap) && (
        <p className="flex items-start gap-1 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {report.address}{' '}
            {hasMap && (
              <a href={`https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`} target="_blank" rel="noopener noreferrer" className="text-primary underline">Ver no mapa</a>
            )}
          </span>
        </p>
      )}
      {report.photo_urls?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {report.photo_urls.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              <img src={url} alt={`Foto ${i + 1} da denúncia`} className="h-20 w-20 rounded-lg border border-border object-cover" loading="lazy" />
            </a>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        {ACTIONS[report.status].map(([status, label, variant]) => (
          <Button key={status} size="sm" variant={variant} className="flex-1 sm:flex-none" onClick={() => onChange(report.id, status)} disabled={saving}>{label}</Button>
        ))}
      </div>
    </li>
  );
}
