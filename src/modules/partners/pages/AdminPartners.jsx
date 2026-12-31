/** Administração › Parceiros: quem anuncia, os banners de cada um e quantas pessoas viram e tocaram. */
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { plural } from '@/core/utils/plural';
import { parseTimestamp } from '@/core/utils/timestamp';
import AdminPage from '@/modules/admin/components/AdminPage';
import { BANNER_POSITIONS, bannerSituation, SITUATION_LABELS } from '../domain/banner';
import { useBannerCount, usePartnerAction, usePartners } from '../hooks/usePartners';

const day = (value) => parseTimestamp(value)?.toLocaleDateString('pt-BR');
const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export default function AdminPartners() {
  const { data = [], isLoading, isError, refetch } = usePartners();
  const visible = useFeatureFlag(FEATURE_FLAG.PUBLIC_PARTNER_BANNERS_V1);
  const action = usePartnerAction();
  const [editing, setEditing] = useState(null); // { type, partner?, banner? }

  async function run(payload, message) {
    try {
      await action.mutateAsync(payload);
      toast.success(message);
      setEditing(null);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  }

  async function removePartner(partner) {
    const ok = await confirmDialog({
      title: `Excluir ${partner.name}?`, description: 'Os banners e as contagens também são apagados. Não dá para desfazer.', confirmLabel: 'Excluir',
    });
    if (ok) await run({ type: 'delete-partner', partner }, 'Parceiro excluído.');
  }

  async function removeBanner(banner) {
    const ok = await confirmDialog({
      title: 'Excluir este banner?', description: 'As contagens dele também são apagadas. Para só tirar do ar, pause.', confirmLabel: 'Excluir',
    });
    if (ok) await run({ type: 'delete-banner', banner }, 'Banner excluído.');
  }

  function toggle(partner, banner) {
    const status = banner.status === 'active' ? 'paused' : 'active';
    return run({ type: 'banner', partner, banner, input: { ...banner, status } }, status === 'active' ? 'Banner ativado.' : 'Banner pausado.');
  }

  return (
    <AdminPage
      title="Parceiros" description="Quem anuncia na plataforma e os banners de cada um."
      actions={<Button onClick={() => setEditing({ type: 'partner' })}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Novo parceiro</Button>}
    >
      {!visible && (
        <p className="rounded-xl border border-border bg-secondary/40 p-3 text-sm text-foreground">
          Os banners estão escondidos do público. Para mostrar, ligue “Parceiros: banners para o público” em Recursos.
        </p>
      )}
      {isLoading && <div className="space-y-2">{[1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>}
      {isError && <Button variant="outline" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && data.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum parceiro ainda. Cadastre o primeiro para poder enviar um banner.</p>
      )}

      <ul className="space-y-4">
        {data.map((partner) => (
          <li key={partner.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div>
              <h2 className="font-bold text-foreground">{partner.name}</h2>
              <p className="break-words text-xs text-muted-foreground">
                {[partner.contactEmail, partner.contactPhone].filter(Boolean).join(' · ') || 'Sem contato'}
              </p>
              {partner.notes && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{partner.notes}</p>}
            </div>
            {partner.banners.map((banner) => (
              <BannerCard
                key={banner.id} banner={banner} busy={action.isPending}
                onEdit={() => setEditing({ type: 'banner', partner, banner })} onToggle={() => toggle(partner, banner)} onDelete={() => removeBanner(banner)}
              />
            ))}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setEditing({ type: 'banner', partner })}><Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Novo banner</Button>
              <Button size="sm" variant="outline" onClick={() => setEditing({ type: 'partner', partner })}>Editar parceiro</Button>
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => removePartner(partner)}>Excluir parceiro</Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {editing?.type === 'partner' && (
            <PartnerForm
              partner={editing.partner} saving={action.isPending}
              onSave={(input) => run({ ...editing, input }, 'Parceiro salvo.')}
            />
          )}
          {editing?.type === 'banner' && (
            <BannerForm
              partner={editing.partner} banner={editing.banner} saving={action.isPending}
              onSave={(input) => run({ ...editing, input }, 'Banner salvo.')}
            />
          )}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

function BannerCard({ banner, busy, onEdit, onToggle, onDelete }) {
  const { data: count } = useBannerCount(banner);
  const situation = bannerSituation(banner);
  const dates = [banner.startDate && `de ${day(banner.startDate)}`, banner.endDate && `até ${day(banner.endDate)}`].filter(Boolean).join(' ');
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <img src={banner.imageUrl} alt={banner.alt} loading="lazy" className="aspect-[5/1] w-full max-w-md rounded-md object-cover" />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Badge variant={situation === 'active' ? 'default' : 'secondary'}>{SITUATION_LABELS[situation]}</Badge>
        <span className="text-foreground">{BANNER_POSITIONS[banner.position] || 'Lugar que não existe mais'}</span>
        <span className="text-xs text-muted-foreground">{dates || 'sem prazo'}</span>
      </div>
      {count && (
        <p className="text-xs text-muted-foreground">
          Neste mês: {plural(count.monthViews, 'vista')} e {plural(count.monthClicks, 'clique')}. No total: {plural(count.views, 'vista')} e {plural(count.clicks, 'clique')}.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onEdit}>Editar</Button>
        <Button size="sm" variant="outline" onClick={onToggle} disabled={busy}>{banner.status === 'active' ? 'Pausar' : 'Ativar'}</Button>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={onDelete}>Excluir</Button>
      </div>
    </div>
  );
}

function PartnerForm({ partner, saving, onSave }) {
  const [form, setForm] = useState({ name: '', contactEmail: '', contactPhone: '', notes: '', ...partner });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
      <DialogHeader>
        <DialogTitle>{partner ? 'Editar parceiro' : 'Novo parceiro'}</DialogTitle>
        <DialogDescription>O contato e as anotações só aparecem para a administração.</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5"><Label htmlFor="partner-name">Nome</Label><Input id="partner-name" value={form.name} onChange={set('name')} maxLength={100} required /></div>
      <div className="space-y-1.5"><Label htmlFor="partner-email">E-mail (opcional)</Label><Input id="partner-email" type="email" value={form.contactEmail} onChange={set('contactEmail')} /></div>
      <div className="space-y-1.5"><Label htmlFor="partner-phone">Telefone (opcional)</Label><Input id="partner-phone" type="tel" value={form.contactPhone} onChange={set('contactPhone')} maxLength={30} /></div>
      <div className="space-y-1.5"><Label htmlFor="partner-notes">Anotações (opcional)</Label><Textarea id="partner-notes" rows={3} value={form.notes} onChange={set('notes')} placeholder="Combinado, valor, com quem falar" /></div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
    </form>
  );
}

function BannerForm({ partner, banner, saving, onSave }) {
  const [form, setForm] = useState({
    imageUrl: '', imageUrlMobile: '', alt: '', linkUrl: '', position: 'feed_inline', status: 'active', ...banner,
    startDate: banner?.startDate || '', endDate: banner?.endDate || '',
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setImage = (key) => (url) => setForm((prev) => ({ ...prev, [key]: url }));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(form); }}>
      <DialogHeader>
        <DialogTitle>{banner ? 'Editar banner' : 'Novo banner'}</DialogTitle>
        <DialogDescription>{partner.name}. Aparece com o aviso “Publicidade”.</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label>Imagem</Label>
        <ImageUpload value={form.imageUrl} onChange={setImage('imageUrl')} folder="partners" label="Enviar imagem" hint="Deitada, 1200 por 240." />
      </div>
      <div className="space-y-1.5">
        <Label>Imagem para celular (opcional)</Label>
        <ImageUpload value={form.imageUrlMobile} onChange={setImage('imageUrlMobile')} folder="partners" label="Enviar para celular" hint="600 por 200, com letras maiores. Sem ela, a de cima aparece bem pequena." />
      </div>
      <div className="space-y-1.5"><Label htmlFor="banner-alt">O que o banner diz</Label><Input id="banner-alt" value={form.alt} onChange={set('alt')} maxLength={200} placeholder="Banho e tosa com 30% de desconto" required /></div>
      <div className="space-y-1.5"><Label htmlFor="banner-link">Página que abre ao tocar</Label><Input id="banner-link" type="url" value={form.linkUrl} onChange={set('linkUrl')} placeholder="https://" required /></div>
      <div className="space-y-1.5">
        <Label htmlFor="banner-position">Onde aparece</Label>
        <select id="banner-position" value={form.position} onChange={set('position')} className={SELECT}>
          {Object.entries(BANNER_POSITIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="banner-start">Primeiro dia (opcional)</Label><Input id="banner-start" type="date" value={form.startDate} onChange={set('startDate')} /></div>
        <div className="space-y-1.5"><Label htmlFor="banner-end">Último dia (opcional)</Label><Input id="banner-end" type="date" min={form.startDate || undefined} value={form.endDate} onChange={set('endDate')} /></div>
      </div>
      <Button type="submit" className="w-full" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
    </form>
  );
}
