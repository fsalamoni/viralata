/** Relatórios do abrigo: quem chegou, foi adotado e voltou no período, e quem está lá hoje. */
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Download, Eye, Heart, Home, PawPrint, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/core/lib/utils';
import { downloadCsv } from '@/core/utils/csv';
import { plural } from '@/core/utils/plural';
import { CURRENT_LOCATION_LABELS } from '@/modules/shelter/domain/core/animal';
import {
  buildReport, inPeriod, MOVEMENT_LABEL, reportPeriods, shelterNow, toDay,
} from '@/modules/shelter/domain/operational/shelterReport';
import { useExhibitions } from '@/modules/shelter/hooks/useExhibitions';
import { useFosters } from '@/modules/shelter/hooks/useFosters';
import { useShelterMovements } from '@/modules/shelter/hooks/useShelterPetRecords';
import { useParticipations } from '@/modules/shelter/hooks/useVolunteerParticipations';

const SPECIES_LABEL = { dog: 'Cachorros', cat: 'Gatos', rabbit: 'Coelhos', bird: 'Pássaros', other: 'Outros' };
const LOCATION_LABEL = { ...CURRENT_LOCATION_LABELS, unknown: 'Não informado' };
const SERIES = [
  { key: 'arrivals', label: 'Chegadas', bar: 'bg-muted-foreground' },
  { key: 'adoptions', label: 'Adoções', bar: 'bg-primary' },
];
const card = 'rounded-2xl border border-border bg-card p-4';

const shortDate = (day) => day.split('-').reverse().join('/');
/** '2026-03' vira 'março de 2026'; '2026' fica como está. */
const bucketName = (key) => (key.length === 4 ? key : new Date(`${key}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
const bucketTick = (key) => (key.length === 4 ? key : new Date(`${key}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''));
const bucketText = (b) => `${bucketName(b.key)}: ${plural(b.arrivals, 'chegada')}, ${plural(b.adoptions, 'adoção', 'adoções')} e ${plural(b.returns, 'volta')}`;

function Chart({ buckets }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...buckets.flatMap((b) => [b.arrivals, b.adoptions]));
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => max / s <= 4) || 1000;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const chosen = buckets.find((b) => b.key === active);

  return (
    <div className="print:hidden" onMouseLeave={() => setActive(null)}>
      <ul className="flex gap-4 text-xs text-foreground">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={cn('h-2.5 w-2.5 rounded-sm', s.bar)} aria-hidden="true" />{s.label}
          </li>
        ))}
      </ul>
      <p className="mt-1 min-h-[2.5rem] text-xs text-muted-foreground first-letter:uppercase sm:min-h-[1.25rem]">
        {chosen ? bucketText(chosen) : 'Escolha uma coluna para ver os números.'}
      </p>
      <div className="relative mt-3 h-44 pl-8">
        {ticks.map((tick) => (
          <div key={tick} className="absolute inset-x-0 flex translate-y-1/2 items-center" style={{ bottom: `${(tick / top) * 100}%` }} aria-hidden="true">
            <span className="w-6 pr-1 text-right text-[11px] leading-none tabular-nums text-muted-foreground">{tick}</span>
            <span className="ml-2 h-px flex-1 bg-border" />
          </div>
        ))}
        <div className="relative flex h-full">
          {buckets.map((b) => (
            <button
              key={b.key}
              type="button"
              aria-label={bucketText(b)}
              onMouseEnter={() => setActive(b.key)}
              onFocus={() => setActive(b.key)}
              onClick={() => setActive(b.key)}
              className={cn('flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-t-md px-0.5', active === b.key && 'bg-muted/60')}
            >
              {SERIES.map((s) => (
                <span
                  key={s.key}
                  className={cn('w-full max-w-6 rounded-t', s.bar)}
                  style={{ height: `${(b[s.key] / top) * 100}%` }}
                />
              ))}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex pl-8 text-center text-[11px] leading-tight text-muted-foreground" aria-hidden="true">
        {buckets.map((b, i) => (
          <span key={b.key} className="min-w-0 flex-1">
            {bucketTick(b.key)}
            {b.key.length > 4 && (i === 0 || b.key.endsWith('-01')) && <span className="block">{b.key.slice(0, 4)}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function Table({ report, byYear }) {
  return (
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th scope="col" className="py-2 font-semibold">{byYear ? 'Ano' : 'Mês'}</th>
          {['Chegadas', 'Adoções', 'Voltas'].map((name) => <th key={name} scope="col" className="py-2 text-right font-semibold">{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {report.buckets.map((b) => (
          <tr key={b.key} className="border-b border-border">
            <th scope="row" className="py-2 text-left font-normal first-letter:uppercase">{bucketName(b.key)}</th>
            <td className="py-2 text-right">{b.arrivals}</td>
            <td className="py-2 text-right">{b.adoptions}</td>
            <td className="py-2 text-right">{b.returns}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-bold">
          <th scope="row" className="py-2 text-left">Total</th>
          <td className="py-2 text-right">{report.arrivals}</td>
          <td className="py-2 text-right">{report.adoptions}</td>
          <td className="py-2 text-right">{report.returns}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function Breakdown({ title, counts, labels, total }) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-bold text-foreground">{title}</h4>
      <ul className="space-y-2">
        {Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([key, value]) => (
          <li key={key} className="text-xs">
            <div className="mb-1 flex justify-between">
              <span className="font-medium text-foreground">{labels[key] || key}</span>
              <span className="tabular-nums text-muted-foreground">{value}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted print:hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((value / total) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Now({ pets }) {
  const now = useMemo(() => shelterNow(pets), [pets]);
  if (!now.total) return null;
  return (
    <section className={cn(card, 'space-y-4')} aria-labelledby="now-title">
      <div>
        <h3 id="now-title" className="text-base font-bold text-foreground">No abrigo hoje</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {plural(now.total, 'pet')}, {plural(now.neutered, 'castrado')}.
          {now.averageStay !== null && ` Tempo médio de espera: ${plural(now.averageStay, 'dia')}.`}
          {now.longest && (
            <> Quem espera há mais tempo é <Link className="font-semibold text-primary underline" to={`/pets/${now.longest.id}`}>{now.longest.name}</Link>, há {plural(now.longest.days, 'dia')}.</>
          )}
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Breakdown title="Por espécie" counts={now.bySpecies} labels={SPECIES_LABEL} total={now.total} />
        <Breakdown title="Por local" counts={now.byLocation} labels={LOCATION_LABEL} total={now.total} />
      </div>
    </section>
  );
}

/** Lares, feiras e voluntários do período. Cada linha leva à aba onde aquilo é registrado. */
function Activity({ clubId, period, has }) {
  // ponytail: lê até 1.000 registros de cada; um abrigo maior que isso pede contagem no servidor.
  const fosters = useFosters(has('foster') ? clubId : null);
  const exhibitions = useExhibitions(has('exhibitions') ? clubId : null, { maxResults: 1000 });
  const participations = useParticipations(has('volunteers') ? clubId : null, { maxResults: 1000 });

  const present = (participations.data || []).filter((p) => p.check_in && inPeriod(toDay(p.check_in), period));
  const hours = Math.round(present.reduce((sum, p) => sum + (p.hours_logged || 0), 0));
  const rows = [
    has('foster') && {
      tab: 'foster', icon: Home, label: 'Lares temporários', query: fosters,
      text: plural((fosters.data || []).filter((f) => !['pending', 'cancelled'].includes(f.status) && inPeriod(toDay(f.start_date), period)).length, 'acolhimento começou', 'acolhimentos começaram'),
    },
    has('exhibitions') && {
      tab: 'exhibitions', icon: Eye, label: 'Feiras de adoção', query: exhibitions,
      text: plural((exhibitions.data || []).filter((e) => e.status === 'completed' && inPeriod(toDay(e.datetime_start), period)).length, 'feira realizada', 'feiras realizadas'),
    },
    has('volunteers') && {
      tab: 'participations', icon: Heart, label: 'Voluntários', query: participations,
      text: `${plural(present.length, 'presença')}${present.length ? ` de ${plural(new Set(present.map((p) => p.volunteer_uid)).size, 'pessoa')}, ${plural(hours, 'hora')}` : ''}`,
    },
  ].filter(Boolean);
  if (!rows.length) return null;

  return (
    <section aria-labelledby="activity-title">
      <h3 id="activity-title" className="mb-3 text-base font-bold text-foreground">Também neste período</h3>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {rows.map(({ tab, icon: Icon, label, query, text }) => (
          <li key={tab}>
            <Link to={`?tab=${tab}`} className="flex min-h-[3.5rem] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50">
              <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-semibold text-foreground">{label}</span>
                <span className="block text-xs text-muted-foreground">
                  {query.isError ? 'Não foi possível carregar agora.' : query.isLoading ? 'Carregando…' : `${text}.`}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground print:hidden" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `has(aba)`: se a pessoa vê aquela aba do painel. */
export default function ShelterReportTab({ clubId, clubName = '', has }) {
  const { pets, movements, failed, isLoading, isError, refetch } = useShelterMovements(clubId);
  const [periodKey, setPeriodKey] = useState('recent');
  const [asTable, setAsTable] = useState(false);
  const periods = useMemo(() => reportPeriods(movements), [movements]);
  const period = periods.find((p) => p.key === periodKey) || periods[0];
  const report = useMemo(() => buildReport(movements, period), [movements, period]);

  if (isError) return <ErrorState title="Não foi possível carregar o relatório" description="Verifique a conexão e tente de novo." onRetry={refetch} />;
  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Carregando o relatório">
        <Skeleton className="h-10 w-48" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (!pets.length) {
    return (
      <EmptyState
        icon={PawPrint}
        title="O relatório começa com o primeiro pet"
        description="Chegadas, adoções e tempo de espera aparecem aqui sozinhos, a partir do que você registra nos pets."
        action={has('animals') && <Button asChild><Link to="?tab=animals">Cadastrar pet</Link></Button>}
      />
    );
  }

  const download = () => downloadCsv(`relatorio-${period.from}-a-${period.to}.csv`, [
    ['Data', 'O que aconteceu', 'Pet', 'Espécie', 'Dias até a adoção'],
    ...report.movements.map((m) => [shortDate(m.day), MOVEMENT_LABEL[m.type], m.pet, SPECIES_LABEL[m.species]?.replace(/s$/, '') || '', m.days ?? '']),
  ]);
  const share = (part, whole, of) => (whole > 0 ? `, ${Math.round((part / whole) * 100)}% ${of}` : '');
  const main = [
    ['Chegadas', report.arrivals],
    [`Adoções${share(report.adoptions, report.arrivals, 'das chegadas')}`, report.adoptions],
    [`Voltas${share(report.returns, report.adoptions, 'das adoções')}`, report.returns],
    ['Espera média até a adoção', report.averageDays === null ? '—' : plural(report.averageDays, 'dia')],
  ];

  return (
    <div className="space-y-5" data-testid="shelter-report">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={period.key} onValueChange={setPeriodKey}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Período"><SelectValue /></SelectTrigger>
          <SelectContent>
            {periods.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" className="flex-1 sm:ml-auto sm:flex-none" onClick={download} disabled={!report.movements.length}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> Baixar planilha
        </Button>
        <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => window.print()}>
          <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" /> Imprimir ou PDF
        </Button>
      </div>

      {failed > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-destructive" role="status">
          Faltam os dados de {plural(failed, 'pet')}: os números abaixo podem estar menores que o real.
          <Button variant="link" size="sm" className="h-auto p-0" onClick={refetch}>Tentar de novo</Button>
        </p>
      )}

      <div id="print-area" className="space-y-5">
        <h2 className="hidden text-xl font-bold print:block">
          Relatório {clubName && `de ${clubName}`}, de {shortDate(period.from)} a {shortDate(period.to)}
        </h2>

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {main.map(([label, value]) => (
            <li key={label} className={card}>
              <span className="block text-2xl font-extrabold leading-tight text-foreground">{value}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </li>
          ))}
        </ul>

        <section className={card} aria-labelledby="chart-title">
          <div className="mb-2 flex items-start justify-between gap-3">
            <h3 id="chart-title" className="text-base font-bold text-foreground">Chegadas e adoções por {period.byYear ? 'ano' : 'mês'}</h3>
            <Button variant="link" size="sm" className="h-auto shrink-0 p-0 print:hidden" onClick={() => setAsTable((v) => !v)}>
              {asTable ? 'Ver gráfico' : 'Ver tabela'}
            </Button>
          </div>
          {!asTable && <Chart buckets={report.buckets} />}
          <div className={asTable ? undefined : 'hidden print:block'}><Table report={report} byYear={period.byYear} /></div>
          <p className="mt-3 text-xs text-muted-foreground">
            A chegada é a data do resgate ou, sem ela, o dia do cadastro. A espera de quem voltou recomeça na volta.
          </p>
        </section>

        <Activity clubId={clubId} period={period} has={has} />
        <Now pets={pets} />
      </div>
    </div>
  );
}
