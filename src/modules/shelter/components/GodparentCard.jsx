/**
 * Convite e acompanhamento de quem apadrinha, na página pública do abrigo
 * (flag SHELTER_GODPARENTS_V1). Some quando o abrigo não publicou o convite,
 * a não ser para quem já é padrinho.
 */
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Copy, HeartHandshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useConfirm } from '@/components/ui/confirm-provider';
import PixQr from '@/components/PixQr';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useClipboard } from '@/core/lib/useClipboard';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { SHELTER_FEATURE_FLAG } from '../domain/constants';
import {
  DEFAULT_AMOUNTS, PAY_DAYS, amountOf, godparentState, monthLabel,
} from '../domain/finance/godparents';
import { todayISO } from '../domain/operational/routines';
import { centsToInput, formatBRL, toCents } from '../domain/store/products';
import {
  useDeclarePayment, useGodparentActive, useGodparentSettings, useMyGodparent, usePledge,
} from '../hooks/useShelterGodparents';
import { Choice, Field, run } from './operations/shared';

const WHOLE = 'all';

function PledgeForm({ clubId, mine, onDone, onCancel }) {
  const { user, userProfile } = useAuth();
  const { data: pets = [] } = useMyPets(clubId);
  const pledge = usePledge(clubId);
  const [form, setForm] = useState({
    name: mine?.name || userProfile?.full_name || user?.displayName || '',
    amount: centsToInput(mine?.amount_cents || DEFAULT_AMOUNTS[1]),
    pay_day: String(mine?.pay_day || PAY_DAYS[1]),
    pet_id: mine?.pet_id || WHOLE,
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const available = pets.filter((p) => !p.status || p.status === 'available' || p.id === form.pet_id);

  const submit = async (e) => {
    e.preventDefault();
    const pet = available.find((p) => p.id === form.pet_id);
    const input = {
      name: form.name, phone: mine?.phone || '', amount_cents: toCents(form.amount), pay_day: Number(form.pay_day),
      pet_id: pet?.id || null, pet_name: (pet?.name || pet?.title || '').slice(0, 80),
    };
    if (await run(pledge, { mine, input }, mine?.status === 'active' ? 'Combinado atualizado.' : 'Obrigado! Agora é só fazer o PIX.')) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="group" aria-label="Valores sugeridos" className="flex flex-wrap gap-2">
        {DEFAULT_AMOUNTS.map((v) => (
          <Button key={v} type="button" size="sm" variant={toCents(form.amount) === v ? 'default' : 'outline'} aria-pressed={toCents(form.amount) === v} onClick={() => set({ amount: centsToInput(v) })}>
            R$ {v / 100}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="gc-amount" label="Valor por mês (R$)">
          <Input id="gc-amount" required inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
        </Field>
        <Field id="gc-day" label="Melhor dia para pagar">
          <Choice id="gc-day" value={form.pay_day} onChange={(pay_day) => set({ pay_day })} options={PAY_DAYS.map((d) => [String(d), `Dia ${d}`])} />
        </Field>
        <Field id="gc-name" label="Seu nome" hint="Só a equipe do abrigo vê.">
          <Input id="gc-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        {available.length > 0 && (
          <Field id="gc-pet" label="Quem você quer apadrinhar">
            <Choice id="gc-pet" value={form.pet_id} onChange={(pet_id) => set({ pet_id })} options={[[WHOLE, 'Todo o abrigo'], ...available.map((p) => [p.id, p.name || p.title || 'Pet sem nome'])]} />
          </Field>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pledge.isPending}>{pledge.isPending ? 'Salvando…' : 'Confirmar'}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Voltar</Button>
      </div>
    </form>
  );
}

function MyPledge({ clubId, club, settings, mine, onEdit }) {
  const declare = useDeclarePayment(clubId);
  const toggle = useGodparentActive(clubId);
  const confirm = useConfirm();
  const { copy } = useClipboard();
  const { waiting, declared } = godparentState(mine, todayISO());
  const month = waiting[0];

  const handleEnd = async () => {
    const ok = await confirm({
      title: 'Encerrar sua contribuição?', description: 'Não há multa nem cobrança. Você pode voltar quando quiser.', confirmLabel: 'Encerrar', cancelLabel: 'Voltar',
    });
    if (ok) await run(toggle, { person: mine, active: false }, 'Contribuição encerrada. Obrigado por ter ajudado!');
  };

  return (
    <div className="space-y-3 text-sm">
      <p>Você ajuda {mine.pet_name || 'todo o abrigo'} com <strong>{formatBRL(mine.amount_cents)}</strong> por mês, dia {mine.pay_day}. Obrigado!</p>
      {declared.map((m) => (
        <p key={m} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 p-3">
          <span>{monthLabel(m)}, {formatBRL(amountOf(mine, m))}: esperando o abrigo conferir.</span>
          <Button size="sm" variant="ghost" disabled={declare.isPending} onClick={() => run(declare, { month: m, paid: false })}>Ainda não paguei</Button>
        </p>
      ))}
      {!month && declared.length === 0 && <p className="rounded-xl bg-muted/50 p-3">Tudo em dia.</p>}
      {month && (
        <div className="space-y-3 rounded-xl border p-3">
          <p className="font-medium">Contribuição de {monthLabel(month)}</p>
          {settings?.pix_key && (
            <>
              <p className="break-all">PIX: <strong>{settings.pix_key}</strong><span className="block text-muted-foreground">Quem recebe: {settings.receiver_name}</span></p>
              <Button size="sm" variant="outline" onClick={() => copy(settings.pix_key, 'Chave PIX copiada!')}><Copy className="mr-1.5 h-4 w-4" /> Copiar chave</Button>
              <PixQr pixKey={settings.pix_key} name={settings.receiver_name} city={club?.city} amountCents={mine.amount_cents} />
            </>
          )}
          <Button className="w-full sm:w-auto" disabled={declare.isPending} onClick={() => run(declare, { month, paid: true, amount: mine.amount_cents }, 'O abrigo foi avisado para conferir.')}>
            Já paguei {monthLabel(month).split(' ')[0]}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={onEdit}>Mudar valor ou dia</Button>
        <Button size="sm" variant="ghost" onClick={handleEnd} disabled={toggle.isPending}>Encerrar</Button>
      </div>
    </div>
  );
}

export default function GodparentCard({ clubId, club }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_GODPARENTS_V1);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: settings } = useGodparentSettings(clubId, enabled);
  const { data: mine } = useMyGodparent(clubId, enabled);
  const [editing, setEditing] = useState(false);
  const active = mine?.status === 'active';

  if (!enabled || (!settings?.open && !active)) return null;

  const start = () => (user ? setEditing(true) : navigate('/login', { state: { from: location } }));

  return (
    <section className="arena-section-card mb-6 rounded-2xl" aria-labelledby="godparent-title">
      <div className="space-y-4 p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <h3 id="godparent-title" className="arena-section-card-title">{active ? 'Seu apadrinhamento' : 'Apadrinhe todo mês'}</h3>
            {!active && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{settings.message || 'Escolha um valor e ajude com ração, remédios e cuidados. Você paga por PIX e encerra quando quiser.'}</p>}
          </div>
        </div>
        {editing && <PledgeForm clubId={clubId} mine={mine} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />}
        {!editing && active && <MyPledge clubId={clubId} club={club} settings={settings} mine={mine} onEdit={start} />}
        {!editing && !active && <Button className="w-full sm:w-auto" onClick={start}>Quero apadrinhar</Button>}
      </div>
    </section>
  );
}
