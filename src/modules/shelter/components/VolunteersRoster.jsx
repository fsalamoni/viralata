/**
 * Voluntários do abrigo: uma linha por pessoa, que abre com contato, ajuda
 * oferecida e ações. Os filtros respondem "quem posso chamar hoje?".
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, HeartHandshake, MapPin, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { parseTimestamp } from '@/core/utils/timestamp';
import { cn } from '@/core/lib/utils';
import { ContactLinks, PersonRow } from '@/modules/users/components/PersonRow';
import { VOLUNTEER_SKILL_LABELS } from '@/modules/shelter/domain/operational/volunteerProfile';
import {
  VOLUNTEER_FILTERS, availabilityPeriodSummary, filterVolunteers, isVolunteerAvailableToday, volunteerActivityLabels,
} from '@/modules/shelter/domain/operational/volunteerRosterView';
import { useShelterVolunteers, useUpdateShelterVolunteer } from '@/modules/shelter/hooks/useVolunteerProfile';

const STATUS_BADGE = { paused: 'Pausado', blocked: 'Bloqueado', left: 'Saiu' };
const CHECK_TEXT = {
  not_required: 'não pedida',
  pending: 'aguardando a sua resposta',
  approved: 'aprovada',
  rejected: 'recusada',
};
const SEARCH_FROM = 8;

/**
 * @param {object} props
 * @param {string} props.shelterClubId
 * @param {{uid: string}} props.actor
 * @param {boolean} props.canInvite quem cuida da equipe pode chamar o voluntário para ela
 * @param {Set<string>} props.memberIds quem já está na equipe
 * @param {(volunteer: object) => Promise<unknown>} props.onInvite
 */
export function VolunteersRoster({ shelterClubId, actor, canInvite, memberIds, onInvite }) {
  const { data: volunteers = [], isLoading, isError, refetch } = useShelterVolunteers(shelterClubId);
  const [filter, setFilter] = useState('all');
  const [skill, setSkill] = useState('');
  const [search, setSearch] = useState('');

  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Carregando voluntários">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-14 w-full rounded-xl" />
      </div>
    );
  }
  if (isError) return <ErrorState title="Não foi possível carregar os voluntários" onRetry={refetch} />;

  const invite = `${window.location.origin}/voluntarios/seja?abrigo=${shelterClubId}`;
  const copyInvite = () => navigator.clipboard.writeText(invite)
    .then(() => toast.success('Link copiado.', { description: 'Envie para quem quer ajudar.' }))
    .catch(() => toast.info('Copie o link:', { description: invite }));

  if (volunteers.length === 0) {
    return (
      <EmptyState
        icon={HeartHandshake}
        title="Nenhum voluntário ainda"
        description="Envie o link de inscrição para quem quer ajudar. Quem se inscrever aparece aqui."
        action={<Button onClick={copyInvite}>Copiar link de inscrição</Button>}
      />
    );
  }

  const count = (key) => filterVolunteers(volunteers, { filter: key }).length;
  const filters = VOLUNTEER_FILTERS.filter(({ key }) => key === 'all' || key === filter || count(key) > 0);
  const skills = Object.keys(VOLUNTEER_SKILL_LABELS).filter((key) => volunteers.some((v) => v.skills?.includes(key)));
  const shown = filterVolunteers(volunteers, { filter, skill, search });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={cn(
              'min-h-[2.5rem] rounded-full border px-3 text-sm font-medium',
              filter === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:border-primary/40',
            )}
          >
            {label} ({count(key)})
          </button>
        ))}
        {skills.length > 1 && (
          <select
            aria-label="Filtrar pelo que a pessoa faz"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            className="min-h-[2.5rem] min-w-0 max-w-full rounded-full border border-border bg-background px-3 text-sm"
          >
            <option value="">Qualquer ajuda</option>
            {skills.map((key) => <option key={key} value={key}>{VOLUNTEER_SKILL_LABELS[key]}</option>)}
          </select>
        )}
        <Button size="sm" variant="outline" className="min-h-[2.5rem] sm:ml-auto" onClick={copyInvite}>
          <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Copiar link de inscrição
        </Button>
      </div>
      {volunteers.length > SEARCH_FROM && (
        <Input type="search" aria-label="Buscar voluntário" placeholder="Buscar pelo nome" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Ninguém com esse filtro.</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((v) => (
            <Volunteer
              key={v.id}
              volunteer={v}
              shelterClubId={shelterClubId}
              actor={actor}
              isMember={memberIds.has(v.id)}
              onInvite={canInvite && !memberIds.has(v.id) ? () => onInvite(v) : null}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Volunteer({ volunteer: v, shelterClubId, actor, isMember, onInvite }) {
  const update = useUpdateShelterVolunteer(shelterClubId);
  const [editingAddress, setEditingAddress] = useState(false);
  const name = v.volunteer_name || 'esta pessoa';
  const activities = volunteerActivityLabels(v.skills);
  const period = availabilityPeriodSummary(v.availability);
  const check = v.background_check_status || 'not_required';
  const accepted = parseTimestamp(v.terms_accepted_at);
  const gone = v.status === 'left';

  const save = async (input, success) => {
    try {
      await update.mutateAsync({ volunteerUid: v.id, input, actor });
      toast.success(success);
      return true;
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
      return false;
    }
  };
  const block = async () => {
    const ok = await confirmDialog({ title: `Bloquear ${name}?`, description: 'A pessoa deixa de ver e de entrar nas escalas do abrigo. Dá para desbloquear depois.', confirmLabel: 'Bloquear' });
    if (ok) save({ status: 'blocked' }, 'Pessoa bloqueada.');
  };
  const leave = async () => {
    const ok = await confirmDialog({ title: `${name} saiu do voluntariado?`, description: 'A pessoa sai da lista. Se quiser voltar, ela mesma se inscreve de novo.', confirmLabel: 'Sim, saiu' });
    if (ok) save({ status: 'left' }, 'Saída registrada.');
  };
  const action = (label, onClick, props) => (
    <Button size="sm" variant="outline" disabled={update.isPending} onClick={onClick} {...props}>{label}</Button>
  );

  return (
    <PersonRow
      name={v.volunteer_name}
      photoUrl={v.volunteer_photo_url}
      summary={[period, activities.join(', ')].filter(Boolean).join(' · ') || 'Ainda não disse como quer ajudar'}
      badges={(
        <>
          {STATUS_BADGE[v.status] && <Badge variant="outline">{STATUS_BADGE[v.status]}</Badge>}
          {v.status === 'active' && isVolunteerAvailableToday(v.availability) && <Badge className="border-transparent bg-success/10 text-success">Pode hoje</Badge>}
          {!gone && check === 'pending' && <Badge className="border-transparent bg-primary/10 text-primary">Checagem pendente</Badge>}
          {isMember && <Badge variant="outline">Também é da equipe</Badge>}
        </>
      )}
    >
      <ContactLinks phone={v.volunteer_phone} email={v.volunteer_email} />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{v.volunteer_address || 'Endereço não anotado'}</span>
        {!gone && (
          <button type="button" className="inline-flex min-h-[2rem] items-center gap-1 font-medium text-primary hover:underline" onClick={() => setEditingAddress(true)}>
            <Edit2 className="h-3 w-3" aria-hidden="true" /> {v.volunteer_address ? 'Mudar' : 'Anotar'}
          </button>
        )}
      </p>
      {accepted && (
        <p className="text-xs text-muted-foreground">
          <Link to="/voluntarios/termo" className="underline">Termo de voluntariado</Link> aceito em {accepted.toLocaleDateString('pt-BR')}
        </p>
      )}

      {!gone && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Checagem de antecedentes: {CHECK_TEXT[check]}</span>
          {check === 'not_required' && action('Pedir checagem', () => save({ background_check_status: 'pending' }, 'Enquanto a checagem não for aprovada, a pessoa não entra em escalas.'), { variant: 'ghost' })}
          {check === 'pending' && action('Aprovar', () => save({ background_check_status: 'approved' }, 'Checagem aprovada.'))}
          {check === 'pending' && action('Recusar', () => save({ background_check_status: 'rejected' }, 'Checagem recusada.'))}
          {['approved', 'rejected'].includes(check) && action('Rever', () => save({ background_check_status: 'pending' }, 'Checagem reaberta.'), { variant: 'ghost' })}
          {v.background_check_notes && <span className="basis-full text-xs text-muted-foreground">Observação: {v.background_check_notes}</span>}
        </div>
      )}

      {!gone && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {onInvite && action('Chamar para a equipe', onInvite)}
          {v.status === 'active' && action('Pausar', () => save({ status: 'paused' }, 'Voluntariado pausado.'))}
          {v.status === 'paused' && action('Retomar', () => save({ status: 'active' }, 'De volta à ativa.'))}
          {v.status === 'blocked' && action('Desbloquear', () => save({ status: 'active' }, 'Pessoa desbloqueada.'))}
          {v.status !== 'blocked' && action('Bloquear', block, { variant: 'ghost', className: 'text-destructive' })}
          {v.status !== 'blocked' && action('Marcar que saiu', leave, { variant: 'ghost' })}
        </div>
      )}

      {editingAddress && (
        <AddressDialog
          name={name}
          initial={v.volunteer_address || ''}
          pending={update.isPending}
          onClose={() => setEditingAddress(false)}
          onSave={async (address) => { if (await save({ volunteer_address: address }, 'Endereço salvo.')) setEditingAddress(false); }}
        />
      )}
    </PersonRow>
  );
}

function AddressDialog({ name, initial, pending, onClose, onSave }) {
  const [value, setValue] = useState(initial);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Endereço de {name}</DialogTitle>
          <DialogDescription>Só quem cuida dos voluntários e a própria pessoa veem.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(value.trim()); }}>
          <Input aria-label="Endereço" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Rua, número, bairro, cidade" maxLength={240} />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={pending}>Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default VolunteersRoster;
