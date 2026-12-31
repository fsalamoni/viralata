/**
 * @fileoverview FostersListV2 (Fase 3, SHELTER_FOSTER_V2): os acolhimentos do
 * abrigo e, abaixo, a lista de lares temporários (quem já acolheu ou se
 * ofereceu na inscrição de voluntário) com contato, disponibilidade,
 * capacidade, tipos de pet aceitos e convite para virar membro.
 * Com a flag desligada, o painel mostra só `FostersList`.
 */

import { useMemo, useState } from 'react';
import {
  Check, Copy, Home, Mail, MapPin, MessageCircle, Phone, Plus, Trash2,
} from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/core/lib/utils';
import {
  FOSTER_PET_TYPES,
  FOSTER_PET_TYPE_LABELS,
} from '@/modules/shelter/domain/operational/foster';
import {
  isFosterAvailableToday,
  fosterAvailabilityPeriodSummary,
  fosterPetTypeLabels,
  fosterCapacitySummary,
} from '@/modules/shelter/domain/operational/fosterRosterView';
import {
  useFosterPeople,
  useFosters,
  useUpdateFosterAvailability,
} from '@/modules/shelter/hooks/useFosters';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  useClub, useMyMembership, useClubMembers, useInviteMemberToClub,
} from '@/modules/organizations/hooks/useClubs';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { canManageClubTeam } from '@/modules/organizations/domain/permissions';
import FostersList from '@/modules/shelter/components/FostersList';
import ProposeFosterDialog, { copyFosterInvite } from '@/modules/shelter/components/ProposeFosterDialog';

const ENV_LABELS = {
  house_yard: 'Casa com quintal',
  house_no_yard: 'Casa sem quintal',
  apartment: 'Apartamento',
  rural: 'Rural',
  shelter_facility: 'Instalação tipo abrigo',
};

function initials(name) {
  return String(name || 'L').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'L';
}

export function FostersListV2({ shelterClubId, actor, canAbriho = false }) {
  const isV2Enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_FOSTER_V2);
  const { data: placements = [], isLoading, isError, refetch } = useFosters(shelterClubId);

  const { data: club } = useClub(shelterClubId);
  const { data: membership } = useMyMembership(shelterClubId);
  const { data: members = [] } = useClubMembers(shelterClubId);
  const { user } = useAuth();
  const uid = user?.uid;

  const inviteMember = useInviteMemberToClub(club);
  const updateAvailability = useUpdateFosterAvailability(shelterClubId);
  const { toast } = useToast();

  const canPromote = canManageClubTeam(club, membership, uid);
  const memberIds = useMemo(() => new Set(members.map((m) => m.user_id)), [members]);
  const { people } = useFosterPeople(shelterClubId);
  const homes = people.filter((p) => p.offered);

  const [editingHome, setEditingHome] = useState(null);
  const [proposeTo, setProposeTo] = useState(null);

  if (!isV2Enabled) return null;
  if (!shelterClubId) return <p className="text-sm text-muted-foreground">Selecione um abrigo.</p>;

  const handlePromote = async (home) => {
    if (memberIds.has(home.foster_uid)) {
      toast({ title: 'Este lar já é membro da equipe.' });
      return;
    }
    if (!(await confirmDialog({
      title: `Promover "${home.name || 'lar temporário'}" a membro permanente?`,
      description: 'Um convite será enviado por notificação. A pessoa aceita ou recusa no próprio sino. Ao aceitar, torna-se membro e pode receber atribuições.',
    }))) return;
    try {
      await inviteMember.mutateAsync({
        user_id: home.foster_uid,
        user_name: home.name || '',
        user_email: home.email || '',
        photo_url: '',
      });
      toast({ title: 'Convite enviado', description: 'O lar temporário receberá uma notificação para aceitar ou recusar.' });
    } catch (err) {
      toast({ title: 'Não foi possível convidar', description: String(err?.message || err), variant: 'destructive' });
    }
  };

  const handleSaveAvailability = async (input) => {
    try {
      await updateAvailability.mutateAsync({
        fosterId: editingHome.latest_placement_id,
        input,
        actor,
      });
      toast({ title: 'Disponibilidade atualizada.' });
      setEditingHome(null);
    } catch (err) {
      toast({ title: 'Erro', description: String(err?.message || err), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <FostersList shelterClubId={shelterClubId} actor={actor} canAbriho={canAbriho} />

      <section className="arena-section-card">
        <div className="arena-section-card-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="arena-section-card-title">Quem pode acolher ({homes.length})</h3>
            <p className="arena-section-card-description">
              Voluntários que recebem um pet em casa por um tempo. Para dar acesso ao painel, promova a membro.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => copyFosterInvite(shelterClubId, toast)}>
            <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Copiar convite
          </Button>
        </div>
        <div className="arena-section-card-body">
          {isLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Carregando lares">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          ) : isError ? (
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar os lares.{' '}
              <button type="button" className="underline" onClick={() => refetch()}>Tentar de novo</button>
            </p>
          ) : homes.length === 0 ? (
            <EmptyState
              icon={Home}
              title="Ninguém se ofereceu ainda"
              description="Copie o convite e mande para quem pode acolher. Quem se inscrever aparece aqui."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {homes.map((home) => (
                <HomeCard
                  key={home.id}
                  home={home}
                  isMember={memberIds.has(home.foster_uid)}
                  canManage={canAbriho}
                  canPromote={canPromote}
                  promoting={inviteMember.isPending}
                  onPropose={() => setProposeTo(home)}
                  onEdit={() => setEditingHome(home)}
                  onPromote={() => handlePromote(home)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {proposeTo && (
        <ProposeFosterDialog
          shelterClubId={shelterClubId}
          shelterName={club?.name}
          people={people}
          initialUid={proposeTo.uid}
          placements={placements}
          actor={actor}
          onClose={() => setProposeTo(null)}
        />
      )}

      {editingHome && (
        <AvailabilityEditorDialog
          home={editingHome}
          pending={updateAvailability.isPending}
          onClose={() => setEditingHome(null)}
          onSave={handleSaveAvailability}
        />
      )}
    </div>
  );
}

/** Um lar temporário: contato, disponibilidade e ações. */
function HomeCard({ home, isMember, canManage, canPromote, promoting, onPropose, onEdit, onPromote }) {
  const period = fosterAvailabilityPeriodSummary(home.availability_dates);
  const petTypes = fosterPetTypeLabels(home.accepted_pet_types);
  const capacity = fosterCapacitySummary(home.capacity);
  const phone = String(home.phone || '').replace(/\D/g, '');
  const details = [
    ENV_LABELS[home.environment],
    capacity,
    petTypes.join(', '),
    period && `Disponível: ${period}`,
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" aria-hidden="true">
          {initials(home.name)}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-foreground">{home.name}</p>
            {isMember && <Badge variant="outline">Também é membro</Badge>}
            {isFosterAvailableToday(home.availability_dates) && (
              <Badge variant="outline" className="border-transparent bg-accent/10 text-accent">Disponível hoje</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {home.active_count > 0 ? `Acolhendo ${home.active_count} pet${home.active_count > 1 ? 's' : ''} agora` : 'Sem pet no momento'}
            {home.pending_count > 0 && ` · ${home.pending_count} proposta${home.pending_count > 1 ? 's' : ''} sem resposta`}
          </p>
          {details.length > 0 && <p className="text-xs text-muted-foreground">{details.join(' · ')}</p>}
          {canManage && home.address && (
            <p className="flex items-start gap-1 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" /> {home.address}
            </p>
          )}
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {phone && (
              <a href={`https://wa.me/${phone.length > 11 ? phone : `55${phone}`}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                <MessageCircle className="h-3 w-3" aria-hidden="true" /> WhatsApp
              </a>
            )}
            {phone && (
              <a href={`tel:${phone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                <Phone className="h-3 w-3" aria-hidden="true" /> {home.phone}
              </a>
            )}
            {home.email && (
              <a href={`mailto:${home.email}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                <Mail className="h-3 w-3" aria-hidden="true" /> E-mail
              </a>
            )}
          </div>
          {home.terms_accepted_at && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Check className="h-3 w-3 text-accent" aria-hidden="true" />
              Termo aceito em {new Date(home.terms_accepted_at).toLocaleDateString('pt-BR')}
            </p>
          )}
        </div>
      </div>
      {(canManage || (canPromote && !isMember)) && (
        <div className="flex flex-wrap gap-2">
          {canManage && <Button size="sm" onClick={onPropose}>Propor um pet</Button>}
          {canManage && home.latest_placement_id && (
            <Button size="sm" variant="outline" onClick={onEdit}>Disponibilidade</Button>
          )}
          {canPromote && !isMember && (
            <Button size="sm" variant="ghost" onClick={onPromote} disabled={promoting}>Promover a membro</Button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Diálogo para editar a disponibilidade declarada do lar: janelas de datas,
 * capacidade (quantidade de pets) e tipos de pet aceitos.
 */
function AvailabilityEditorDialog({ home, pending, onClose, onSave }) {
  const [windows, setWindows] = useState(() =>
    Array.isArray(home?.availability_dates) && home.availability_dates.length
      ? home.availability_dates.map((w) => ({ start_date: w.start_date || '', end_date: w.end_date || '' }))
      : [{ start_date: '', end_date: '' }],
  );
  const [capacity, setCapacity] = useState(
    Number.isFinite(home?.capacity) ? String(home.capacity) : '',
  );
  const [petTypes, setPetTypes] = useState(() => new Set(home?.accepted_pet_types || []));
  const [error, setError] = useState('');

  const togglePetType = (t) => {
    setPetTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t); else next.add(t);
      return next;
    });
  };

  const setWindow = (i, key, value) => {
    setWindows((prev) => prev.map((w, idx) => (idx === i ? { ...w, [key]: value } : w)));
  };
  const addWindow = () => setWindows((prev) => [...prev, { start_date: '', end_date: '' }]);
  const removeWindow = (i) => setWindows((prev) => prev.filter((_, idx) => idx !== i));

  const handleSubmit = () => {
    setError('');
    // Filtra janelas completas; valida fim >= início.
    const cleanWindows = [];
    for (const w of windows) {
      if (!w.start_date && !w.end_date) continue; // linha vazia → ignora
      if (!w.start_date || !w.end_date) {
        setError('Preencha início e fim de cada janela (ou remova a linha).');
        return;
      }
      if (w.end_date < w.start_date) {
        setError('Em cada janela, a data final deve ser igual ou posterior à inicial.');
        return;
      }
      cleanWindows.push({ start_date: w.start_date, end_date: w.end_date });
    }

    const input = {
      availability_dates: cleanWindows,
      accepted_pet_types: Array.from(petTypes),
    };
    if (capacity !== '') {
      const n = Number(capacity);
      if (!Number.isInteger(n) || n < 0 || n > 50) {
        setError('Capacidade deve ser um número inteiro entre 0 e 50.');
        return;
      }
      input.capacity = n;
    }
    onSave(input);
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Disponibilidade do lar temporário</DialogTitle>
          <DialogDescription>
            {home?.name ? `${home.name} · ` : ''}
            Datas em que o lar fica à disposição para acolher pets, quantidade e tipos de pet aceitos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Janelas de disponibilidade</Label>
            {windows.map((w, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[120px]">
                  <Label htmlFor={`start-${i}`} className="text-[11px] text-muted-foreground">Início</Label>
                  <Input
                    id={`start-${i}`}
                    type="date"
                    value={w.start_date}
                    onChange={(e) => setWindow(i, 'start_date', e.target.value)}
                  />
                </div>
                <div className="flex-1 min-w-[120px]">
                  <Label htmlFor={`end-${i}`} className="text-[11px] text-muted-foreground">Fim</Label>
                  <Input
                    id={`end-${i}`}
                    type="date"
                    value={w.end_date}
                    onChange={(e) => setWindow(i, 'end_date', e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-muted-foreground hover:text-red-700"
                  title="Remover janela"
                  onClick={() => removeWindow(i)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={addWindow}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Adicionar janela
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="foster-capacity">Capacidade (quantidade de pets)</Label>
            <Input
              id="foster-capacity"
              type="number"
              min={0}
              max={50}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="Ex.: 2"
              className="max-w-[140px]"
            />
          </div>

          <div className="space-y-2">
            <Label>Tipos de pet aceitos</Label>
            <div className="flex flex-wrap gap-2">
              {FOSTER_PET_TYPES.map((t) => {
                const active = petTypes.has(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => togglePetType(t)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:border-primary/40',
                    )}
                  >
                    {active && <Check className="h-3 w-3" />} {FOSTER_PET_TYPE_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={pending}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default FostersListV2;
