/**
 * Admin › Funções e permissões (flag `admin_roles_v1`): quem é quem, os cargos
 * que os abrigos dão em um toque e quem pode criar abrigo e comunidade.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_ROLES, FUNCTIONS, PRESET_LIMIT, normalizeRoles } from '@/core/domain/roles';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag, usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { updatePlatformSettingsSection } from '@/core/services/platformSettingsService';
import { MEMBER_PERMISSIONS } from '@/modules/organizations/domain/memberPermissions';
import AdminPage from '../components/AdminPage';

const BOX = 'space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5';

function Preset({ preset, onChange, onRemove }) {
  const { id, label, description, permissions } = preset;
  const toggle = (key) => onChange({ permissions: permissions.includes(key) ? permissions.filter((k) => k !== key) : [...permissions, key] });
  const given = MEMBER_PERMISSIONS.filter((p) => permissions.includes(p.key)).map((p) => p.label.toLowerCase()).join(', ');
  return (
    <li>
      <details className="rounded-xl border border-border p-4" open={!label || undefined}>
        <summary className="cursor-pointer text-foreground">
          <span className="font-semibold">{label || 'Cargo novo'}</span>
          <span className="text-sm text-muted-foreground"> · {given || 'sem permissões'}</span>
        </summary>
        <div className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`nome-${id}`}>Nome do cargo</Label>
            <Input id={`nome-${id}`} value={label} maxLength={PRESET_LIMIT.label} required onChange={(e) => onChange({ label: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`descricao-${id}`}>O que a pessoa faz</Label>
            <Textarea id={`descricao-${id}`} rows={2} value={description} maxLength={PRESET_LIMIT.description} onChange={(e) => onChange({ description: e.target.value })} />
          </div>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium text-foreground">O que pode fazer no painel</legend>
            {MEMBER_PERMISSIONS.map((p) => (
              <label key={p.key} className="flex min-h-11 cursor-pointer items-start gap-3">
                <Checkbox className="mt-0.5" checked={permissions.includes(p.key)} onCheckedChange={() => toggle(p.key)} />
                <span>
                  <span className="block text-sm font-medium text-foreground">{p.label}</span>
                  <span className="block text-xs text-muted-foreground">{p.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={onRemove}>
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Tirar da lista
          </Button>
        </div>
      </details>
    </li>
  );
}

const OPEN = [
  ['clubs', 'Receber abrigos novos', 'Qualquer conta cadastra um abrigo. O selo de verificado continua com você.'],
  ['communities', 'Receber comunidades novas', 'Qualquer conta cria uma comunidade.'],
];

export default function AdminRoles() {
  const enabled = useFeatureFlag(FEATURE_FLAG.ADMIN_ROLES_V1);
  const { settings, isLoading } = usePlatformSettings();
  const { user } = useAuth();
  const [form, setForm] = useState(settings.roles);
  const [saving, setSaving] = useState(false);
  const saved = JSON.stringify(settings.roles);
  useEffect(() => { setForm(JSON.parse(saved)); }, [saved]);
  if (!enabled) return isLoading ? null : <Navigate to="/admin" replace />;

  const changed = JSON.stringify(form) !== saved;
  const incomplete = form.presets.some((p) => !p.label.trim() || !p.permissions.length);
  const setPreset = (id, next) => setForm((f) => ({ ...f, presets: f.presets.map((p) => (p.id === id ? { ...p, ...next } : p)) }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePlatformSettingsSection('roles', form, user);
      setForm(normalizeRoles(form));
      toast.success('Salvo. Já vale para todo mundo.');
    } catch {
      toast.error('Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminPage title="Funções e permissões" description="O que cada pessoa pode ser, os cargos prontos dos abrigos e quem pode criar.">
      <form onSubmit={save} className="space-y-6">
        <section className={BOX}>
          <div>
            <h2 className="text-lg font-bold text-foreground">Cargos prontos para os abrigos</h2>
            <p className="text-sm text-muted-foreground">O abrigo dá um cargo em um toque e pode ajustar depois. Mudar aqui não mexe em quem já recebeu.</p>
          </div>
          <ul className="space-y-3">
            {form.presets.map((p) => (
              <Preset
                key={p.id} preset={p} onChange={(next) => setPreset(p.id, next)}
                onRemove={() => setForm((f) => ({ ...f, presets: f.presets.filter((x) => x.id !== p.id) }))}
              />
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button" variant="outline" disabled={form.presets.length >= PRESET_LIMIT.count}
              onClick={() => setForm((f) => ({ ...f, presets: [...f.presets, { id: `cargo-${Date.now()}`, label: '', description: '', permissions: [] }] }))}
            >
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Novo cargo
            </Button>
            <Button type="button" variant="ghost" onClick={() => setForm((f) => ({ ...f, presets: DEFAULT_ROLES.presets }))}>Voltar aos cargos originais</Button>
          </div>
        </section>

        <section className={BOX}>
          <div>
            <h2 className="text-lg font-bold text-foreground">Quem pode criar</h2>
            <p className="text-sm text-muted-foreground">Desligado, só você cria. O que já existe continua igual.</p>
          </div>
          {OPEN.map(([key, label, hint]) => (
            <label key={key} className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium text-foreground">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
              <Switch checked={form.open[key]} aria-label={label} onCheckedChange={(on) => setForm((f) => ({ ...f, open: { ...f.open, [key]: on } }))} />
            </label>
          ))}
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving || !changed || incomplete}>{saving ? 'Salvando…' : 'Salvar'}</Button>
          {incomplete && <p className="text-sm text-muted-foreground">Todo cargo precisa de um nome e de pelo menos uma permissão.</p>}
        </div>
      </form>

      <section className={BOX}>
        <div>
          <h2 className="text-lg font-bold text-foreground">Quem é quem</h2>
          <p className="text-sm text-muted-foreground">
            Uma conta só, com funções que se somam. Os nomes mostrados ao escolher uma função mudam em <Link to="/admin/aparencia?tab=textos" className="font-semibold text-primary underline underline-offset-4">Aparência e textos</Link>.
          </p>
        </div>
        <dl className="divide-y divide-border">
          {FUNCTIONS.map(([name, does, from]) => (
            <div key={name} className="py-3 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-sm font-semibold text-foreground">{name}</dt>
              <dd className="text-sm text-muted-foreground"><span className="block text-foreground">{does}</span>{from}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AdminPage>
  );
}
