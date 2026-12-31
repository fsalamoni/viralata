/** Ouvidoria do abrigo para o público (/organizacoes/:orgId/ouvidoria): enviar e acompanhar pelo protocolo. */
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, Copy, MessageSquareWarning, Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useClipboard } from '@/core/lib/useClipboard';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { Choice, Field, run } from '@/modules/shelter/components/operations/shared';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  OMBUD_KINDS, OMBUD_KIND_LABELS, OMBUD_STATUS_LABELS, formatProtocol,
} from '@/modules/shelter/domain/operational/ombud';
import { useFindOmbud, useSendOmbud } from '@/modules/shelter/hooks/useOmbud';

const card = 'space-y-5 rounded-2xl border border-border bg-card p-5';
const EMPTY = { kind: '', body: '', contact_name: '', contact: '' };

function Sent({ protocol, onAgain }) {
  const { copy, copied } = useClipboard();
  return (
    <div className={`${card} text-center`}>
      <CheckCircle2 className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-foreground">Mensagem enviada</h2>
        <p className="text-sm text-muted-foreground">
          Guarde este protocolo. Ele é a única forma de ver a resposta, e não dá para recuperar depois.
        </p>
      </div>
      <p className="select-all rounded-xl bg-muted px-3 py-4 font-mono text-lg font-bold tracking-wide text-foreground">{formatProtocol(protocol)}</p>
      <div className="grid gap-2">
        <Button onClick={() => copy(formatProtocol(protocol))}>
          <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> {copied ? 'Copiado' : 'Copiar protocolo'}
        </Button>
        <Button variant="ghost" onClick={onAgain}>Enviar outra mensagem</Button>
      </div>
    </div>
  );
}

function SendForm({ clubId }) {
  const send = useSendOmbud(clubId);
  const [form, setForm] = useState(EMPTY);
  const [identified, setIdentified] = useState(false);
  const [protocol, setProtocol] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  if (protocol) return <Sent protocol={protocol} onAgain={() => { setProtocol(null); setForm(EMPTY); setIdentified(false); }} />;

  const submit = async (e) => {
    e.preventDefault();
    const input = identified ? form : { ...form, contact_name: '', contact: '' };
    await run({ mutateAsync: async () => setProtocol(await send.mutateAsync(input)) });
  };

  return (
    <form onSubmit={submit} className={card}>
      <Field id="ombud-kind" label="O que você quer enviar?">
        <Choice id="ombud-kind" value={form.kind} onChange={(kind) => set({ kind })} options={OMBUD_KINDS} />
      </Field>
      <Field id="ombud-body" label="Mensagem" hint="Diga o que aconteceu, quando e onde. Evite dados que identifiquem você, se quiser ficar anônimo.">
        <Textarea id="ombud-body" required rows={6} minLength={20} maxLength={2000} value={form.body} onChange={(e) => set({ body: e.target.value })} />
      </Field>
      <label htmlFor="ombud-identify" className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <Checkbox id="ombud-identify" checked={identified} onCheckedChange={(v) => setIdentified(v === true)} />
        Quero me identificar
      </label>
      {identified ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ombud-name" label="Seu nome">
            <Input id="ombud-name" required maxLength={80} value={form.contact_name} onChange={(e) => set({ contact_name: e.target.value })} />
          </Field>
          <Field id="ombud-contact" label="E-mail ou telefone">
            <Input id="ombud-contact" maxLength={120} value={form.contact} onChange={(e) => set({ contact: e.target.value })} />
          </Field>
        </div>
      ) : (
        <p className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
          Sua mensagem vai anônima: o abrigo não recebe seu nome nem sua conta.
        </p>
      )}
      <Button type="submit" className="w-full" disabled={!form.kind || send.isPending}>
        {send.isPending ? 'Enviando…' : 'Enviar'}
      </Button>
    </form>
  );
}

function Track({ clubId }) {
  const find = useFindOmbud(clubId);
  const [protocol, setProtocol] = useState('');
  const found = find.data;
  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); run(find, protocol); }} className={card}>
        <Field id="ombud-protocol" label="Protocolo">
          <Input id="ombud-protocol" required autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX" className="font-mono uppercase" value={protocol} onChange={(e) => setProtocol(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={find.isPending}>
          <Search className="mr-2 h-4 w-4" aria-hidden="true" /> {find.isPending ? 'Procurando…' : 'Ver andamento'}
        </Button>
      </form>
      {found && (
        <article className={card} aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{OMBUD_STATUS_LABELS[found.status]}</Badge>
            <span className="text-sm text-muted-foreground">
              {OMBUD_KIND_LABELS[found.kind]}, {new Date(found.created_at_ms).toLocaleDateString('pt-BR')}
            </span>
          </div>
          <p className="whitespace-pre-line break-words text-sm text-foreground">{found.body}</p>
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">Resposta do abrigo</h3>
            <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{found.reply || 'Ainda sem resposta. Volte em alguns dias.'}</p>
          </div>
        </article>
      )}
    </div>
  );
}

export default function ShelterOmbud() {
  const { orgId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_OMBUD_V1);
  const { data: club } = useClub(orgId);

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6 pb-12">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link to={`/organizacoes/${orgId}`}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Voltar ao abrigo</Link>
      </Button>
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Ouvidoria{club?.name ? ` · ${club.name}` : ''}</h1>
        <p className="text-sm text-muted-foreground">Só a administração do abrigo lê. Você acompanha a resposta pelo protocolo.</p>
      </header>
      {!enabled ? (
        <EmptyState icon={MessageSquareWarning} title="Ouvidoria indisponível" description="Fale com o abrigo pela página dele." />
      ) : (
        <Tabs defaultValue="send">
          <TabsList className="arena-tab-bar">
            <TabsTrigger value="send" className="arena-tab-pill">Enviar</TabsTrigger>
            <TabsTrigger value="track" className="arena-tab-pill">Acompanhar</TabsTrigger>
          </TabsList>
          <TabsContent value="send" className="mt-4">
            {user ? <SendForm clubId={orgId} /> : (
              <EmptyState
                icon={MessageSquareWarning}
                title="Entre para enviar"
                description="Pedimos a conta só para evitar mensagens automáticas. Ela não vai junto com a mensagem."
                action={<Button asChild><Link to="/login" state={{ from: location }}>Entrar</Link></Button>}
              />
            )}
          </TabsContent>
          <TabsContent value="track" className="mt-4"><Track clubId={orgId} /></TabsContent>
        </Tabs>
      )}
      <p className="text-sm text-muted-foreground">
        Viu um animal em perigo?{' '}
        <Link to="/denuncias/nova" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">Denuncie maus-tratos</Link>
      </p>
    </div>
  );
}
