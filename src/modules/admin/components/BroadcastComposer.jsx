/** Escreve um aviso e mostra quantas pessoas vão receber antes de enviar. */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { plural } from '@/core/utils/plural';
import { BROADCAST_SEGMENTS, resolveSegmentUserIds, sendSegmentedBroadcast } from '../services/broadcastService';

const EMPTY = { title: '', message: '', link: '' };

export default function BroadcastComposer() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [segment, setSegment] = useState('all');
  const [city, setCity] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  async function handleSend(e) {
    e.preventDefault();
    setSending(true);
    try {
      const userIds = (await resolveSegmentUserIds(segment, { city })).filter((id) => id !== user.uid);
      if (!userIds.length) {
        toast.error('Ninguém neste grupo além de você.');
        return;
      }
      const ok = await confirmDialog({
        title: `Enviar para ${plural(userIds.length, 'pessoa')}?`, description: 'Não dá para cancelar depois de enviar.', confirmLabel: 'Enviar', destructive: false,
      });
      if (!ok) return;
      const sent = await sendSegmentedBroadcast({ userIds, segment, city, ...form, actor: user });
      toast.success(`Aviso enviado para ${plural(sent, 'pessoa')}.`);
      setForm(EMPTY);
      qc.invalidateQueries({ queryKey: ['admin-notifications'] });
    } catch (err) {
      toast.error(err?.message || 'Não foi possível enviar. Tente de novo.');
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSend} className="space-y-4 rounded-xl border border-border bg-card p-4">
      <h2 className="font-bold text-foreground">Escrever um aviso</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="bc-segment">Para quem</Label>
          <select id="bc-segment" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={segment} onChange={(e) => setSegment(e.target.value)}>
            {BROADCAST_SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        {segment === 'city' && (
          <div className="space-y-1.5"><Label htmlFor="bc-city">Cidade</Label><Input id="bc-city" value={city} onChange={(e) => setCity(e.target.value)} required /></div>
        )}
      </div>
      <div className="space-y-1.5"><Label htmlFor="bc-title">Título</Label><Input id="bc-title" value={form.title} onChange={set('title')} maxLength={120} required /></div>
      <div className="space-y-1.5"><Label htmlFor="bc-message">Mensagem</Label><Textarea id="bc-message" rows={3} value={form.message} onChange={set('message')} maxLength={500} required /></div>
      <div className="space-y-1.5">
        <Label htmlFor="bc-link">Página que abre ao tocar (opcional)</Label>
        <Input id="bc-link" value={form.link} onChange={set('link')} placeholder="/feed" pattern="/.*" title="Comece com uma barra, como /feed" />
      </div>
      <Button type="submit" disabled={sending} className="w-full sm:w-auto">{sending ? 'Aguarde…' : 'Conferir e enviar'}</Button>
    </form>
  );
}
