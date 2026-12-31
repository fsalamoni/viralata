/** Admin › Pets: encontra qualquer anúncio, inclusive os de quem excluiu a conta. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { petDisplayName, petPhotoUrl, petSummaryLine } from '@/modules/pets/domain/petSummary';
import { useAdminClubs, useAdminDeletePet, useAdminPets, useAdminUsers } from '../hooks/useAdmin';
import { findPetOwner } from '../domain/petOwner';
import AdminPage from '../components/AdminPage';

const PAGE_SIZE = 30;
const STATUS = { available: 'Disponível', in_process: 'Em processo', adopted: 'Adotado', unavailable: 'Indisponível' };

export default function AdminPets() {
  const { data: pets = [], isLoading, isError, refetch } = useAdminPets();
  const { data: users } = useAdminUsers();
  const { data: clubs } = useAdminClubs();
  const remove = useAdminDeletePet();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const rows = useMemo(() => pets.map((pet) => ({ pet, ...findPetOwner(pet, users, clubs) })), [pets, users, clubs]);
  const orphans = rows.filter((r) => r.orphan);
  const term = search.trim().toLowerCase();
  const found = rows
    .filter((r) => filter === 'all' || (filter === 'orphan' ? r.orphan : r.pet.status === filter))
    .filter((r) => !term || `${petDisplayName(r.pet)} ${petSummaryLine(r.pet)} ${r.ownerName || ''}`.toLowerCase().includes(term));

  async function handleDelete(pet) {
    const ok = await confirmDialog({
      title: `Excluir ${petDisplayName(pet)}?`,
      description: 'O anúncio sai do ar. Não dá para desfazer.',
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(pet.id);
      toast.success('Pet excluído.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível excluir. Tente de novo.');
    }
  }

  return (
    <AdminPage title="Pets" description="Todos os pets cadastrados, inclusive os que não aparecem na busca pública.">
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, raça, cidade ou responsável" aria-label="Buscar pet" className="pl-9" />
        </div>
        <FilterChipsRow
          field="pets" value={filter} ariaLabel="Mostrar"
          onChange={(value) => { setFilter(value); setLimit(PAGE_SIZE); }}
          options={[
            { value: 'all', label: `Todos (${pets.length})` },
            ...Object.entries(STATUS).map(([value, label]) => ({ value, label: `${label} (${pets.filter((p) => p.status === value).length})` })),
            ...(orphans.length ? [{ value: 'orphan', label: `Sem responsável (${orphans.length})` }] : []),
          ]}
        />
        {filter === 'orphan' && (
          <p className="text-sm text-muted-foreground">São de quem excluiu a conta. Se ninguém for assumir, exclua o anúncio.</p>
        )}
      </div>

      {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && found.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum pet encontrado.</p>}

      <ul className="space-y-2">
        {found.slice(0, limit).map(({ pet, ownerName, orphan }) => (
          <li key={pet.id} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
            <Link to={`/pets/${pet.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <img src={petPhotoUrl(pet) || '/placeholder-pet.svg'} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" decoding="async" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{petDisplayName(pet, 'Sem nome')}</span>
                <span className="block truncate text-xs text-muted-foreground">{petSummaryLine(pet)}</span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge variant={pet.status === 'available' ? 'default' : 'secondary'}>{STATUS[pet.status] || 'Sem situação'}</Badge>
                  {orphan ? 'Sem responsável' : ownerName}
                </span>
              </span>
            </Link>
            <Button variant="ghost" size="icon" className="shrink-0 text-destructive hover:text-destructive" onClick={() => handleDelete(pet)} disabled={remove.isPending} aria-label={`Excluir ${petDisplayName(pet)}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
      {found.length > limit && (
        <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>Mostrar mais ({found.length - limit})</Button>
      )}
    </AdminPage>
  );
}
