/** Porta de entrada de abrigo e de comunidade: aceitar um convite, abrir um dos seus, usar um código ou criar. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { Field, QueryState, run } from '@/modules/shelter/components/operations/shared';

const place = (group) => [group.city, group.state].filter(Boolean).join(' / ');

/**
 * @param {object} props
 * @param {object} props.mine consulta com os grupos da pessoa (`id, name, city, state, my_role`)
 * @param {object} props.join mutação que recebe o código e devolve o grupo
 * @param {(id: string) => void} props.onOpen
 * @param {{ createTo: string, createLabel: string, browseTo: string, browseLabel: string }} props.links
 */
export default function GroupEntry({
  title, hint, icon: Icon, image, mine, mineLabel, join, onOpen, links, canCreate = true, codeExample, initialCode = '', testId, children,
}) {
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-xl space-y-6 px-4 py-6 pb-12');
  const [code, setCode] = useState(initialCode);
  const submit = async (e) => {
    e.preventDefault();
    const group = await run(join, code.trim());
    if (group) onOpen(group.id);
  };

  const codeForm = (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-4">
      <Field id="invite-code" label="Tenho um código de convite">
        <div className="flex gap-2">
          <Input id="invite-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder={codeExample} autoComplete="off" autoCapitalize="characters" />
          <Button type="submit" disabled={join.isPending}>{join.isPending ? 'Entrando…' : 'Entrar'}</Button>
        </div>
      </Field>
    </form>
  );

  return (
    <div className={page} data-testid={testId}>
      <header>
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
      </header>

      {children}

      {/* Quem abriu o link do convite vê o código, já preenchido, antes da própria lista. */}
      {initialCode && codeForm}

      <QueryState queries={[mine]} what={mineLabel.toLowerCase()}>
        {() => mine.data.length > 0 && (
          <ul className="space-y-2" aria-label={mineLabel}>
            {mine.data.map((group) => (
              <li key={group.id}>
                <button
                  type="button" onClick={() => onOpen(group.id)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50"
                >
                  {group[image]
                    ? <img src={group[image]} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                    : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-foreground">{group.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[place(group), group.my_role === 'admin' && 'Você administra'].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>

      {!initialCode && codeForm}

      <div className="flex flex-col gap-2 sm:flex-row">
        {canCreate && <Button asChild variant="outline"><Link to={links.createTo} state={{ from: 'v4-persona' }}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> {links.createLabel}</Link></Button>}
        <Button asChild variant="ghost"><Link to={links.browseTo}>{links.browseLabel}</Link></Button>
      </div>
    </div>
  );
}
