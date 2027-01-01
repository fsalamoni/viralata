/** Admin › Configurações: textos e limites que valem para todo mundo. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag, usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { PLATFORM_SETTINGS_DEFAULTS } from '@/core/platformSettings';
import { updatePlatformSettingsSection } from '@/core/services/platformSettingsService';
import AdminPage from '../components/AdminPage';

const FIELDS = [
  ['ui_labels', 'header_create_pet_cta', 'Botão de cadastrar pet, no topo do site', { maxLength: 48 }],
  ['ui_labels', 'mobile_create_pet_cta', 'Botão de cadastrar pet, na barra do celular', { maxLength: 24 }],
  ['ui_text', 'feed_hero_description', 'Frase no alto da página de pets', { maxLength: 320, as: Textarea, rows: 2 }],
  ['operational_limits', 'notifications_dropdown_limit', 'Quantos avisos o sino mostra (5 a 50)', { type: 'number', min: 5, max: 50 }],
  ['operational_limits', 'admin_notifications_limit', 'Quantos avisos recentes a administração vê (50 a 500)', { type: 'number', min: 50, max: 500 }],
];
const pick = (settings) => Object.fromEntries(FIELDS.map(([section, key]) => [key, String(settings[section][key])]));

export default function AdminPlatformSettings() {
  const { user } = useAuth();
  const { settings, isLoading } = usePlatformSettings();
  const [form, setForm] = useState(() => pick(settings));
  const textsElsewhere = useFeatureFlag(FEATURE_FLAG.ADMIN_APPEARANCE_V1);
  const fields = textsElsewhere ? FIELDS.filter(([section]) => section === 'operational_limits') : FIELDS;
  const [saving, setSaving] = useState(false);
  const saved = pick(settings);
  const changed = FIELDS.filter(([, key]) => form[key] !== saved[key]);

  useEffect(() => { setForm(pick(settings)); }, [settings]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      for (const section of new Set(changed.map(([name]) => name))) {
        const values = Object.fromEntries(FIELDS.filter(([name]) => name === section).map(([, key]) => [key, form[key]]));
        await updatePlatformSettingsSection(section, values, user);
      }
      toast.success('Configurações salvas.');
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPage
      title={textsElsewhere ? 'Limites' : 'Configurações'}
      description={textsElsewhere ? <>Quantidades que valem para todas as pessoas. As frases do site ficam em <Link to="/admin/aparencia?tab=textos" className="font-semibold text-primary underline underline-offset-4">Aparência e textos</Link>.</> : 'Textos e limites que valem para todas as pessoas.'}
    >
      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-border bg-card p-4">
        {fields.map(([, key, label, { as: Field = Input, ...props }]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={key}>{label}</Label>
            <Field id={key} value={form[key]} onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))} disabled={isLoading} required {...props} />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving || !changed.length}>{saving ? 'Salvando…' : 'Salvar'}</Button>
          <Button type="button" variant="outline" onClick={() => { const original = pick(PLATFORM_SETTINGS_DEFAULTS); setForm((prev) => ({ ...prev, ...Object.fromEntries(fields.map(([, key]) => [key, original[key]])) })); }}>{textsElsewhere ? 'Voltar às quantidades originais' : 'Voltar aos textos originais'}</Button>
        </div>
      </form>
    </AdminPage>
  );
}
