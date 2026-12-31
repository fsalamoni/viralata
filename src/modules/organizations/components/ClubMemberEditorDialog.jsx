/**
 * Dados de uma pessoa da equipe. Ao lado de cada campo, quem pode vê-lo na
 * página do abrigo (`privacy_map`). Montar só quando aberto.
 */
import { useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateMemberProfile } from '../hooks/useClubs';
import { MEMBER_FIELD as F, PRIVACY_LEVEL, PRIVACY_LEVEL_LABELS } from '../domain/constants';
import { normalizePrivacyMap } from '../domain/privacy';
import { normalizeMemberInput } from '../domain/validators';

const FIELDS = [
  { key: 'user_name', privacy: F.FULL_NAME, label: 'Nome', max: 120, required: true },
  { key: 'title', privacy: F.TITLE, label: 'Função', max: 120, placeholder: 'Ex.: veterinária, coordenador' },
  { key: 'whatsapp', privacy: F.WHATSAPP, label: 'WhatsApp', max: 30, type: 'tel', placeholder: '(51) 99999-9999' },
  { key: 'phone', privacy: F.PHONE, label: 'Telefone', max: 30, type: 'tel' },
  { key: 'user_email', privacy: F.EMAIL, label: 'E-mail', max: 200, type: 'email' },
  { key: 'address', label: 'Endereço', max: 240, note: 'Só a equipe vê' },
  { key: 'bio', privacy: F.BIO, label: 'Sobre a pessoa', max: 2000, rows: 2 },
  { key: 'history', privacy: F.HISTORY, label: 'História no abrigo', max: 4000, rows: 2, placeholder: 'Ex.: cuida dos animais desde 2018' },
];

export default function ClubMemberEditorDialog({ clubId, member, onClose }) {
  const updateProfile = useUpdateMemberProfile(clubId);
  const [form, setForm] = useState(() => ({
    photo_url: member.photo_url || '',
    ...Object.fromEntries(FIELDS.map(({ key }) => [key, member[key] || ''])),
    privacy_map: normalizePrivacyMap(member.privacy_map),
  }));
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e) => {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync({ member, input: normalizeMemberInput(form) });
      toast.success('Dados salvos.');
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar.');
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Dados de {member.user_name || 'quem faz parte'}</DialogTitle>
          <DialogDescription>Ao lado de cada campo, escolha quem pode vê-lo na página do abrigo.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <ImageUpload value={form.photo_url} onChange={(url) => set('photo_url', url)} folder="members" shape="circle" label="Enviar foto" />
          {FIELDS.map(({ key, privacy, label, max, rows, note, ...input }) => {
            const id = `member-${key}`;
            const Field = rows ? Textarea : Input;
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={id} className="text-sm font-medium text-foreground">{label}</label>
                  {privacy ? (
                    <select
                      aria-label={`Quem vê: ${label}`}
                      value={form.privacy_map[privacy] === PRIVACY_LEVEL.FOLLOWERS ? PRIVACY_LEVEL.MEMBERS : form.privacy_map[privacy]}
                      onChange={(e) => set('privacy_map', { ...form.privacy_map, [privacy]: e.target.value })}
                      className="min-h-[2rem] rounded-md border border-border bg-background px-2 text-xs text-muted-foreground"
                    >
                      {Object.entries(PRIVACY_LEVEL_LABELS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </select>
                  ) : <span className="text-xs text-muted-foreground">{note}</span>}
                </div>
                <Field id={id} rows={rows} maxLength={max} value={form[key]} onChange={(e) => set(key, e.target.value)} {...input} />
              </div>
            );
          })}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={updateProfile.isPending}>{updateProfile.isPending ? 'Salvando…' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
