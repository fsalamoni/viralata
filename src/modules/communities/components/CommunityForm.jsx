/** Dados da comunidade: criar, configurar e administrar usam o mesmo formulário. */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Choice, Field } from '@/modules/shelter/components/operations/shared';
import { COMMUNITY_VISIBILITY_LABELS, normalizeCommunityVisibility } from '../domain/constants';

/**
 * @param {object} [community] vazio para criar
 * @param {boolean} [platform] mostra destaque e posição, que só a administração da plataforma muda
 * @param {(data: object) => void} onSubmit
 */
export default function CommunityForm({ community = {}, platform = false, saving, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => ({
    name: community.name || '',
    description: community.description || '',
    city: community.city || '',
    state: community.state || '',
    cover_url: community.cover_url || '',
    visibility: normalizeCommunityVisibility(community.visibility),
    ...(platform && { featured: Boolean(community.featured), priority: community.priority || 0 }),
  }));
  const id = (field) => `community-${community.id || 'new'}-${field}`;
  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value?.target ? value.target.value : value }));

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
      <Field id={id('name')} label="Nome">
        <Input id={id('name')} required maxLength={120} value={form.name} onChange={set('name')} placeholder="Ex.: Protetores da Zona Leste" />
      </Field>
      <Field id={id('description')} label="Sobre a comunidade">
        <Textarea id={id('description')} rows={3} maxLength={2000} value={form.description} onChange={set('description')} placeholder="Quem deve participar e para quê?" />
      </Field>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field id={id('city')} label="Cidade (opcional)"><Input id={id('city')} value={form.city} onChange={set('city')} /></Field>
        <Field id={id('state')} label="UF"><Input id={id('state')} maxLength={2} className="uppercase" value={form.state} onChange={set('state')} /></Field>
      </div>
      <div className="space-y-2">
        <Label>Capa (opcional)</Label>
        <ImageUpload value={form.cover_url} onChange={set('cover_url')} folder="communities" label="Enviar capa" />
      </div>
      <Field id={id('visibility')} label="Quem encontra">
        <Choice id={id('visibility')} value={form.visibility} onChange={set('visibility')} options={Object.entries(COMMUNITY_VISIBILITY_LABELS)} />
      </Field>
      {platform && (
        <>
          <Field id={id('priority')} label="Posição na lista" hint="Número maior vem antes.">
            <Input id={id('priority')} type="number" value={form.priority} onChange={set('priority')} />
          </Field>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.featured} onChange={(e) => set('featured')(e.target.checked)} />
            Mostrar em destaque
          </label>
        </>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : submitLabel}</Button>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>}
      </div>
    </form>
  );
}
