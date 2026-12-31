/**
 * @fileoverview Componente: ExhibitionForm (Fase 11).
 *
 * Formulário para criar/editar uma vitrine. 5 seções:
 *   O evento (título, organizador)
 *   2. Local (endereço)
 *   3. Janela de tempo (start/end)
 *   4. Configurações (requires_volunteers, co_organizers)
 *   5. Notas
 *
 * Feature flag: `shelter_exhibition_workflow_v1` (default OFF).
 */

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useCreateExhibition } from '@/modules/shelter/hooks/useExhibitions';

function toLocalDatetimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // Formato: YYYY-MM-DDTHH:MM
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeInput(local) {
  if (!local) return null;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function ExhibitionForm({ shelterClubId, actor, onCreated, onCancel }) {
  const [title, setTitle] = useState('');
  const [organizerName, setOrganizerName] = useState(actor?.displayName || '');
  const [address, setAddress] = useState('');
  const [datetimeStart, setDatetimeStart] = useState('');
  const [datetimeEnd, setDatetimeEnd] = useState('');
  const [requiresVolunteers, setRequiresVolunteers] = useState(false);
  const [notes, setNotes] = useState('');

  const createMutation = useCreateExhibition(shelterClubId);
  const { toast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 3) {
      toast({ title: 'Erro', description: 'Título deve ter ao menos 3 caracteres.', variant: 'destructive' });
      return;
    }
    if (address.trim().length < 3) {
      toast({ title: 'Erro', description: 'Informe o endereço do evento.', variant: 'destructive' });
      return;
    }
    const startIso = fromLocalDatetimeInput(datetimeStart);
    const endIso = fromLocalDatetimeInput(datetimeEnd);
    if (!startIso || !endIso) {
      toast({ title: 'Erro', description: 'Datas inválidas.', variant: 'destructive' });
      return;
    }
    if (new Date(endIso) <= new Date(startIso)) {
      toast({ title: 'Erro', description: 'Data final deve ser depois da inicial.', variant: 'destructive' });
      return;
    }

    try {
      const r = await createMutation.mutateAsync({
        input: {
          title: title.trim(),
          organizer_uid: actor.uid,
          organizer_name: organizerName.trim() || null,
          venue: { address: address.trim() },
          datetime_start: startIso,
          datetime_end: endIso,
          requires_volunteers: requiresVolunteers,
          notes: notes.trim() || undefined,
        },
        actor,
      });
      toast({ title: 'Vitrine criada.' });
      onCreated?.(r);
    } catch (err) {
      toast({ title: 'Erro', description: String(err?.message || err), variant: 'destructive' });
    }
  };

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title">Nova vitrine</h3>
      </div>
      <div className="arena-section-card-body">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Básicos */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">O evento</h3>
            <div>
              <label htmlFor="ex-title" className="text-sm font-medium">Título *</label>
              <Input
                id="ex-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Vitrine da Praça XV"
                required
                minLength={3}
                maxLength={200}
              />
            </div>
            <div>
              <label htmlFor="ex-org" className="text-sm font-medium">Nome do organizador</label>
              <Input
                id="ex-org"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                placeholder="Opcional"
                maxLength={200}
              />
            </div>
          </section>

          {/* 2. Local */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Onde</h3>
            <div>
              <label htmlFor="ex-address" className="text-sm font-medium">Endereço *</label>
              <Input
                id="ex-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Praça XV, 100 — Centro"
                required
                minLength={3}
                maxLength={300}
              />
            </div>
          </section>

          {/* 3. Janela de tempo */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Quando</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label htmlFor="ex-start" className="text-sm font-medium">Início *</label>
                <Input
                  type="datetime-local"
                  id="ex-start"
                value={datetimeStart}
                  onChange={(e) => setDatetimeStart(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ex-end" className="text-sm font-medium">Fim *</label>
                <Input
                  type="datetime-local"
                  id="ex-end"
                value={datetimeEnd}
                  onChange={(e) => setDatetimeEnd(e.target.value)}
                  required
                />
              </div>
            </div>
          </section>

          {/* 4. Configurações */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Voluntários</h3>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresVolunteers}
                onChange={(e) => setRequiresVolunteers(e.target.checked)}
              />
              Precisa de voluntários (você monta as escalas depois de criar)
            </label>
          </section>

          {/* 5. Notas */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground">Observações</h3>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lembretes, instruções especiais, o que levar, etc."
              maxLength={2000}
              rows={3}
            />
          </section>

          <div className="flex gap-2 justify-end">
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancelar
              </Button>
            )}
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Criando…' : 'Criar vitrine'}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}

export { toLocalDatetimeInput };
