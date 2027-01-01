/**
 * Admin › Aparência e textos (flag `admin_appearance_v1`). Cada mudança aparece na
 * hora, só nesta aba; publicar, guardar e descartar ficam na faixa da prévia.
 */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { ArrowDown, ArrowUp, Bell, History, Home, Image, Palette, RotateCcw, Shapes, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ImageUpload } from '@/components/ui/image-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  COLOR_FIELDS, EMPTY_APPEARANCE, FONT_OPTIONS, HOME_SECTIONS, IMAGE_FIELDS, ROUND_OPTIONS, THEME, panelTones, themeTones,
} from '@/core/domain/appearance';
import { NOTICE_TEXTS, SITE_TEXTS, noticeFields, unknownFields } from '@/core/domain/siteTexts';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useColorMode } from '@/core/hooks/useColorMode';
import { hexToHslString, hslStringToHex } from '@/core/lib/color';
import { useFeatureFlag, usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { cn } from '@/core/lib/utils';
import { formatAuditDate } from '@/core/services/auditService';
import AdminNav from '@/modules/organizations/components/AdminNav';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import AdminPage from '../components/AdminPage';
import { useAppearanceDraft, useAppearanceEditor, useAppearanceVersions } from '../hooks/useAppearanceAdmin';

const without = (source, key) => Object.fromEntries(Object.entries(source).filter(([k]) => k !== key));

function Box({ title, hint, children }) {
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Undo({ label, onClick }) {
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onClick} aria-label={`Voltar ao original: ${label}`}>
      <RotateCcw className="mr-1.5 h-4 w-4" aria-hidden="true" /> Original
    </Button>
  );
}

function Choice({ legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, label]) => (
          <label key={key} className={cn('inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-medium focus-within:ring-2 focus-within:ring-ring', key === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted')}>
            <input type="radio" className="sr-only" name={legend} checked={key === value} onChange={() => onChange(key)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ColorField({ id, label, hint, chosen, shown, onChange, onUndo }) {
  const adjusted = chosen && hslStringToHex(chosen) !== hslStringToHex(shown);
  return (
    <li className="flex items-start gap-3 py-3">
      <input
        id={id}
        type="color"
        value={hslStringToHex(chosen || shown)}
        onChange={(e) => { const hsl = hexToHslString(e.target.value); if (hsl) onChange(hsl); }}
        className="h-12 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1"
      />
      <div className="min-w-0 flex-1">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {adjusted && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-foreground">
            <span className="h-4 w-4 shrink-0 rounded border border-border" style={{ background: `hsl(${shown})` }} aria-hidden="true" />
            Ajustamos o tom para o texto continuar fácil de ler.
          </p>
        )}
      </div>
      {chosen && <Undo label={label} onClick={onUndo} />}
    </li>
  );
}

function Colors({ appearance, show }) {
  const { isDark, setMode } = useColorMode();
  const [mode, setEditing] = useState(isDark ? 'dark' : 'light');
  const { colors } = appearance;
  const tones = themeTones(appearance, mode);
  const set = (next) => show({ ...appearance, colors: { ...colors, ...next } });
  // A prévia acompanha o tema que está sendo mudado, senão a cor escolhida não aparece.
  const edit = (next) => { setEditing(next); setMode(next); };
  return (
    <Box title="Cores" hint="Cada tema tem as suas. Sem cor própria no escuro, ele usa a do claro em um tom que dá para ler.">
      <Choice legend="Tema" options={[['light', 'Claro'], ['dark', 'Escuro']]} value={mode} onChange={edit} />
      <ul className="divide-y divide-border">
        {COLOR_FIELDS.map(({ key, label, hint }) => (
          <ColorField
            key={`${mode}-${key}`} id={`cor-${key}`} label={label} hint={hint}
            chosen={colors[mode][key]} shown={tones[key] || THEME[mode][key]}
            onChange={(hsl) => set({ [mode]: { ...colors[mode], [key]: hsl } })}
            onUndo={() => set({ [mode]: without(colors[mode], key) })}
          />
        ))}
        <ColorField
          id="cor-panel" label="Faixas escuras" hint="Abertura da página inicial e topo das páginas. Vale nos dois temas."
          chosen={colors.panel} shown={panelTones(colors.panel)[0]}
          onChange={(panel) => set({ panel })} onUndo={() => show({ ...appearance, colors: without(colors, 'panel') })}
        />
      </ul>
    </Box>
  );
}

function Shape({ appearance, show }) {
  return (
    <Box title="Forma" hint="Vale para o site todo. Os botões continuam arredondados.">
      <Choice legend="Cantos" options={ROUND_OPTIONS} value={appearance.round || '1'} onChange={(round) => show({ ...appearance, round })} />
      <Choice legend="Letra dos títulos" options={FONT_OPTIONS} value={appearance.font || 'sora'} onChange={(font) => show({ ...appearance, font })} />
    </Box>
  );
}

function Images({ appearance, show }) {
  return (
    <Box title="Logo e imagens" hint="Use só imagens suas ou com autorização. O ícone do aplicativo instalado não muda por aqui.">
      {IMAGE_FIELDS.map(({ key, label, hint }) => (
        <div key={key} className="space-y-2">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <ImageUpload
            value={appearance.images[key]} folder="platform" label={`Enviar ${label.toLowerCase()}`} hint={hint}
            onChange={(url) => show({ ...appearance, images: url ? { ...appearance.images, [key]: url } : without(appearance.images, key) })}
          />
        </div>
      ))}
    </Box>
  );
}

function HomePage({ appearance, show }) {
  const { order, hidden } = appearance.home;
  const set = (next) => show({ ...appearance, home: { order, hidden, ...next } });
  const move = (key, step) => {
    const next = order.filter((k) => k !== key);
    next.splice(order.indexOf(key) + step, 0, key);
    set({ order: next });
  };
  return (
    <Box title="Página inicial" hint="A abertura vem sempre primeiro. Escolha a ordem do resto e o que aparece.">
      <ol className="divide-y divide-border">
        {order.map((key, i) => {
          const label = HOME_SECTIONS.find(([k]) => k === key)[1];
          const visible = !hidden.includes(key);
          return (
            <li key={key} className="flex items-center gap-2 py-3">
              <span className={cn('min-w-0 flex-1 text-sm font-medium', visible ? 'text-foreground' : 'text-muted-foreground')}>{i + 1}. {label}{!visible && ' (escondida)'}</span>
              <Button type="button" variant="ghost" size="icon" disabled={i === 0} aria-label={`Subir: ${label}`} onClick={() => move(key, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon" disabled={i === order.length - 1} aria-label={`Descer: ${label}`} onClick={() => move(key, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></Button>
              <Switch checked={visible} aria-label={`Mostrar: ${label}`} onCheckedChange={(on) => set({ hidden: on ? hidden.filter((k) => k !== key) : [...hidden, key] })} />
            </li>
          );
        })}
      </ol>
      <Button asChild variant="outline"><Link to="/?previa=1">Ver a página inicial</Link></Button>
    </Box>
  );
}

/** Guarda o que está sendo digitado: o texto salvo perde os espaços das pontas. */
function TextField({ id, label, original, max, value, fields, onChange }) {
  const [typed, setTyped] = useState(value);
  useEffect(() => { setTyped((now) => (now.trim() === value ? now : value)); }, [value]);
  const Field = max > 90 ? Textarea : Input;
  const unknown = fields ? unknownFields(id, typed) : [];
  return (
    <div className="space-y-1.5">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {value && <Undo label={label} onClick={() => onChange('')} />}
      </div>
      <Field
        id={id} value={typed} placeholder={original} maxLength={max} rows={Field === Textarea ? 3 : undefined}
        aria-describedby={fields ? `${id}-campos` : undefined}
        onChange={(e) => { setTyped(e.target.value); onChange(e.target.value); }}
      />
      {fields && (
        <p id={`${id}-campos`} className={cn('text-xs', unknown.length ? 'font-medium text-destructive' : 'text-muted-foreground')}>
          {unknown.length
            ? `Este aviso não tem ${unknown.map((f) => `{${f}}`).join(', ')}. ${fields.length ? `Use só ${fields.map((f) => `{${f}}`).join(', ')}.` : 'Escreva sem chaves.'}`
            : fields.length > 0 && `Pode usar ${fields.map((f) => `{${f}}`).join(', ')}.`}
        </p>
      )}
    </div>
  );
}

/** Lista de textos por assunto, um grupo aberto por vez que a pessoa escolher. */
function TextGroups({ groups, appearance, show, originals = {} }) {
  return groups.map(([page, path, items]) => {
    const changed = items.filter(([key]) => appearance.texts[key]).length;
    return (
      <details key={page} className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer font-semibold text-foreground">{page}{changed > 0 && <span className="font-normal text-muted-foreground"> · {changed} {changed === 1 ? 'mudado' : 'mudados'}</span>}</summary>
        <div className="mt-4 space-y-4">
          {path && <Button asChild variant="outline" size="sm"><Link to={path}>Ver a página</Link></Button>}
          {items.map(([key, label, original, max]) => (
            <TextField
              key={key} id={key} label={label} original={originals[key] || original} max={max} value={appearance.texts[key] || ''}
              fields={path ? null : noticeFields(key)}
              onChange={(text) => show({ ...appearance, texts: { ...appearance.texts, [key]: text } })}
            />
          ))}
        </div>
      </details>
    );
  });
}

function Texts({ appearance, show }) {
  const { settings } = usePlatformSettings();
  // Três textos já podiam ser mudados em Configurações: o original deles é o de lá.
  const earlier = {
    'pets.frase': settings.ui_text.feed_hero_description,
    'pets.botao_topo': settings.ui_labels.header_create_pet_cta,
    'pets.botao_celular': settings.ui_labels.mobile_create_pet_cta,
  };
  return (
    <Box title="Textos" hint="Campo vazio usa o texto original, que aparece em cinza.">
      <TextGroups groups={SITE_TEXTS} appearance={appearance} show={show} originals={earlier} />
    </Box>
  );
}

function Notices({ appearance, show }) {
  return (
    <Box title="Avisos automáticos" hint="O que chega no sino das pessoas. Campo vazio usa o texto original, em cinza. As palavras entre chaves, como {pet}, são trocadas pelo nome certo na hora do envio. Não aparece na prévia: vale depois de publicar.">
      <TextGroups groups={NOTICE_TEXTS} appearance={appearance} show={show} />
    </Box>
  );
}

function Versions({ show, published }) {
  const versions = useAppearanceVersions();
  return (
    <Box title="Histórico" hint="Abra uma versão para ver como ficava. Ela só volta ao ar se você publicar de novo.">
      <Button type="button" variant="outline" onClick={() => show(EMPTY_APPEARANCE)}><RotateCcw className="mr-1.5 h-4 w-4" aria-hidden="true" /> Ver a aparência original</Button>
      <QueryState queries={[versions]} what="o histórico">
        {() => (versions.data.length ? (
          <ul className="divide-y divide-border">
            {versions.data.map((v, i) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">{formatAuditDate(v.created_at)}{i === 0 && ' · no ar'}</span>
                  <span className="block text-muted-foreground">{[v.by_name, v.changes].filter(Boolean).join(' · ')}</span>
                </span>
                {i > 0 && <Button type="button" variant="outline" size="sm" onClick={() => show(v.appearance)}>Abrir esta versão</Button>}
              </li>
            ))}
          </ul>
        ) : <EmptyState icon={History} title="Nada publicado ainda" description={published ? 'O site está com a aparência original.' : ''} />)}
      </QueryState>
    </Box>
  );
}

const TABS = [
  ['cores', 'Cores', Palette, Colors],
  ['forma', 'Forma', Shapes, Shape],
  ['imagens', 'Logo e imagens', Image, Images],
  ['inicio', 'Página inicial', Home, HomePage],
  ['textos', 'Textos', Type, Texts],
  ['avisos', 'Avisos', Bell, Notices],
  ['historico', 'Histórico', History, Versions],
].map(([key, label, icon, View]) => ({ key, to: key, label, icon, View }));

export default function AdminAppearance() {
  const enabled = useFeatureFlag(FEATURE_FLAG.ADMIN_APPEARANCE_V1);
  const [params] = useSearchParams();
  const editor = useAppearanceEditor();
  const draft = useAppearanceDraft();
  if (!enabled) return <FlagOff to="/admin" />;
  const { key, View } = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  return (
    <AdminPage title="Aparência e textos" description="Mude e veja na hora, navegando pelo site. Só vale para as outras pessoas quando você publicar.">
      {draft.data && !editor.preview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-highlight/25 p-4 text-sm text-foreground">
          <p>Você tem um rascunho guardado.</p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" disabled={editor.dropDraft.isPending} onClick={() => editor.dropDraft.mutate()}>Apagar</Button>
            <Button size="sm" onClick={() => editor.show(draft.data)}>Continuar</Button>
          </div>
        </div>
      )}
      <AdminNav label="O que mudar" items={TABS} activeKey={key} />
      <div className={cn(editor.preview && 'pb-32')}><View {...editor} /></div>
    </AdminPage>
  );
}
