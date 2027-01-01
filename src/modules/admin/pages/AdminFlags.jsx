/** Admin › Recursos: liga e desliga novidades. Cada recurso novo nasce desligado. */
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { FEATURE_FLAG, FEATURE_FLAG_META } from '@/core/featureFlags';
import { usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { formatAuditDate } from '@/core/services/auditService';
import { listFeatureFlagHistory, markFlagsMigrationApplied, setFeatureFlag } from '@/core/services/platformSettingsService';
import AdminPage from '../components/AdminPage';
import { groupFlags, missingFor } from '../domain/adminMap';

const FLAGS = Object.entries(FEATURE_FLAG_META)
  .map(([key, meta]) => ({ key, ...meta }))
  .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));

export default function AdminFlags() {
  const { user } = useAuth();
  const { settings, isLoading } = usePlatformSettings();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const { data: history = [] } = useQuery({ queryKey: ['admin', 'flag-history'], queryFn: () => listFeatureFlagHistory(20) });
  const [search, setSearch] = useState(params.get('busca') || '');
  const [filter, setFilter] = useState('all');
  const [saving, setSaving] = useState('');

  // Grava uma vez, no banco, o mapa já migrado. Sem isto a migração valeria só na memória
  // e o valor antigo voltaria a cada visita.
  const persisted = useRef(false);
  useEffect(() => {
    if (!isLoading && settings?.feature_flags && !persisted.current) {
      persisted.current = true;
      markFlagsMigrationApplied(user, settings.feature_flags);
    }
  }, [isLoading, settings, user]);

  const isOn = (flag) => Boolean(settings.feature_flags[flag.key]);
  const hub = isOn({ key: FEATURE_FLAG.ADMIN_HUB_V1 });
  const on = FLAGS.filter(isOn).length;
  const term = search.trim().toLowerCase();
  const found = FLAGS
    .filter((flag) => filter === 'all' || isOn(flag) === (filter === 'on'))
    .filter((flag) => !term || `${flag.label} ${flag.description} ${flag.key}`.toLowerCase().includes(term));

  async function toggle(flag, enabled) {
    setSaving(flag.key);
    try {
      await setFeatureFlag(flag.key, enabled, user);
      toast.success(`${flag.label}: ${enabled ? 'ligado' : 'desligado'}.`);
      qc.invalidateQueries({ queryKey: ['admin', 'flag-history'] });
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving('');
    }
  }

  return (
    <AdminPage title="Recursos" description="Ligue uma novidade e ela aparece para todo mundo. Desligar esconde de novo, sem apagar nada.">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar recurso" aria-label="Buscar recurso" className="pl-9" />
        </div>
        <FilterChipsRow
          field="flags" value={filter} onChange={setFilter} ariaLabel="Mostrar"
          options={[
            { value: 'all', label: `Todos (${FLAGS.length})` },
            { value: 'on', label: `Ligados (${on})` },
            { value: 'off', label: `Desligados (${FLAGS.length - on})` },
          ]}
        />
      </div>

      {isLoading ? <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div> : (
        <div className="space-y-6">
          {(hub ? groupFlags(found) : [['', found]]).map(([title, flags]) => (
            <section key={title} className="space-y-2">
              {title && <h2 className="font-bold text-foreground">{title}</h2>}
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {flags.map((flag) => {
                  const missing = hub && missingFor(flag.key, (key) => isOn({ key }));
                  return (
                    <li key={flag.key} className="flex items-start justify-between gap-4 p-4">
                      <label htmlFor={flag.key} className="min-w-0 cursor-pointer space-y-0.5">
                        <span className="block text-sm font-semibold text-foreground">{flag.label}</span>
                        <span className="block text-sm text-muted-foreground">{flag.description}</span>
                        {missing && <span className="block text-sm font-medium text-foreground">Só aparece depois de ligar também: {missing}.</span>}
                      </label>
                      <Switch id={flag.key} aria-label={flag.label} checked={isOn(flag)} disabled={saving === flag.key} onCheckedChange={(checked) => toggle(flag, checked === true)} />
                    </li>
                  );
                })}
                {flags.length === 0 && <li className="p-8 text-center text-sm text-muted-foreground">Nenhum recurso encontrado.</li>}
              </ul>
            </section>
          ))}
          {hub && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum recurso encontrado.</p>}
        </div>
      )}

      {history.length > 0 && (
        <details className="rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">Últimas mudanças</summary>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {history.map((h) => (
              <li key={h.id}>
                <span className="font-medium text-foreground">{FEATURE_FLAG_META[h.details?.flag]?.label || h.details?.flag}</span>
                {': '}{(h.details?.to_value ?? h.details?.enabled) ? 'ligado' : 'desligado'} por {h.actor_name}, {formatAuditDate(h.created_at, h.created_at_ms)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </AdminPage>
  );
}
