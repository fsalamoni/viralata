/** Voluntários da feira: as escalas com vagas e quem já confirmou. */
import { useState } from 'react';
import { Clock, HeartHandshake, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { eventWhen, toLocalInput } from '@/core/utils/time';
import { SHIFT_ROLE_LABELS } from '@/modules/shelter/domain/operational/exhibition';
import { useExhibitionAction, useShifts } from '@/modules/shelter/hooks/useExhibitions';
import { ParticipationsList } from './ParticipationsList';
import { Choice, Field, FormDialog, QueryState, Section, run } from './operations/shared';

const ROLES = Object.entries(SHIFT_ROLE_LABELS);

function ShiftForm({ clubId, exhibition, actor, onClose }) {
  const create = useExhibitionAction('createShift', clubId, actor);
  const [form, setForm] = useState({
    role: 'cuidador', start: toLocalInput(exhibition.datetime_start), end: toLocalInput(exhibition.datetime_end), slots: '2', notes: '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  return (
    <FormDialog
      title="Nova escala" description="Os voluntários do abrigo veem a vaga e entram sozinhos." submitLabel="Abrir vagas"
      pending={create.isPending} onClose={onClose}
      onSubmit={async () => {
        const input = {
          role: form.role,
          start_at: new Date(form.start).toISOString(),
          end_at: new Date(form.end).toISOString(),
          slots_total: Number(form.slots),
          notes: form.notes.trim() || undefined,
        };
        if (await run(create, [exhibition.id, input], 'Vagas abertas.')) onClose();
      }}
    >
      <Field id="shift-role" label="Para fazer o quê">
        <Choice id="shift-role" value={form.role} onChange={(role) => set({ role })} options={ROLES} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="shift-start" label="Chega">
          <Input id="shift-start" type="datetime-local" required value={form.start} onChange={(e) => set({ start: e.target.value })} />
        </Field>
        <Field id="shift-end" label="Sai">
          <Input id="shift-end" type="datetime-local" required min={form.start} value={form.end} onChange={(e) => set({ end: e.target.value })} />
        </Field>
      </div>
      <Field id="shift-slots" label="Quantas pessoas">
        <Input id="shift-slots" type="number" inputMode="numeric" required min={1} max={1000} value={form.slots} onChange={(e) => set({ slots: e.target.value })} />
      </Field>
      <Field id="shift-notes" label="Observação (opcional)">
        <Input id="shift-notes" maxLength={500} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Ex.: precisa ter carro" />
      </Field>
    </FormDialog>
  );
}

export function ExhibitionShifts({ clubId, exhibition, actor, editable }) {
  const [creating, setCreating] = useState(false);
  const query = useShifts(clubId, exhibition.id);
  const setSlots = useExhibitionAction('setShiftSlots', clubId, actor);
  const remove = useExhibitionAction('deleteShift', clubId, actor);
  const shifts = query.data || [];
  const newButton = editable && <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Nova escala</Button>;

  const changeSlots = async (s) => {
    const answer = await confirmDialog({ title: 'Quantas pessoas nesta escala?', input: `Hoje são ${s.slots_total}`, confirmLabel: 'Salvar', destructive: false });
    if (answer) await run(setSlots, [exhibition.id, s.id, Number(answer)], 'Vagas atualizadas.');
  };
  const handleRemove = async (s) => {
    const ok = await confirmDialog({
      title: `Excluir a escala "${SHIFT_ROLE_LABELS[s.role]}"?`,
      description: s.slots_filled ? 'Quem já confirmou recebe um aviso.' : undefined,
      confirmLabel: 'Excluir',
    });
    if (ok) await run(remove, [exhibition.id, s], 'Escala excluída.');
  };

  return (
    <>
      <Section title="Voluntários" action={shifts.length > 0 && newButton}>
        <QueryState queries={[query]} what="as escalas">
          {() => (shifts.length === 0 ? (
            <EmptyState
              icon={HeartHandshake}
              title="Nenhuma escala"
              description={editable ? 'Precisa de ajuda no dia? Diga o horário e quantas pessoas. Os voluntários do abrigo recebem a vaga e confirmam sozinhos.' : 'Esta feira não teve escalas.'}
              action={newButton}
            />
          ) : (
            <ul className="space-y-3">
              {shifts.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-4">
                  <div className="min-w-0 flex-[1_1_14rem] space-y-1">
                    <p className="font-semibold text-foreground">{SHIFT_ROLE_LABELS[s.role] || s.role}</p>
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="block first-letter:uppercase">{eventWhen(s.start_at, s.end_at)}</span>
                    </p>
                    {s.notes && <p className="text-sm text-muted-foreground">{s.notes}</p>}
                  </div>
                  {editable ? (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => changeSlots(s)} aria-label={`${s.slots_filled} de ${s.slots_total} confirmados. Mudar as vagas`}>
                        {s.slots_filled} de {s.slots_total} confirmados
                      </Button>
                      <Button size="icon" variant="ghost" className="text-destructive" aria-label={`Excluir a escala ${SHIFT_ROLE_LABELS[s.role]}`} onClick={() => handleRemove(s)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{s.slots_filled} de {s.slots_total} confirmados</p>
                  )}
                </li>
              ))}
            </ul>
          ))}
        </QueryState>
      </Section>
      {shifts.some((s) => s.slots_filled > 0) && <ParticipationsList shelterClubId={clubId} exhibitionId={exhibition.id} actor={actor} canManage />}
      {creating && <ShiftForm clubId={clubId} exhibition={exhibition} actor={actor} onClose={() => setCreating(false)} />}
    </>
  );
}
