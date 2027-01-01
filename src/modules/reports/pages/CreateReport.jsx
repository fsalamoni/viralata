/** Denunciar maus-tratos (/denuncias/nova), acompanhar e reabrir o documento de cada denúncia (?ver=<id>). */
import { useEffect } from 'react';
import {
  Link, useLocation, useNavigate, useSearchParams,
} from 'react-router-dom';
import { ChevronRight, Phone } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatAuditDate } from '@/core/services/auditService';
import ReportForm from '../components/ReportForm';
import ReportReceipt from '../components/ReportReceipt';
import { reportTitle } from '../domain/report';
import { useMyReports } from '../hooks/useReports';
import { useSiteText } from '@/core/lib/appearanceStore';

const HOME = '/denuncias/nova';

/** Quem investiga maus-tratos é a polícia, não a Viralata: os telefones vêm antes do formulário. */
const PHONES = [
  { number: '190', who: 'Polícia Militar', when: 'O animal está em perigo agora' },
  { number: '181', who: 'Disque-Denúncia', when: 'Sem urgência e sem dizer seu nome. Atende em muitos estados' },
  { number: '0800 061 8080', who: 'Ibama', when: 'Animal silvestre, como papagaio ou macaco' },
];
const STATUS = {
  pending: ['Em análise', 'secondary'], resolved: ['Resolvida', 'success'], dismissed: ['Arquivada', 'outline'],
};

function Phones() {
  return (
    <section aria-labelledby="report-phones" className="rounded-2xl border border-destructive/40 bg-destructive/5 px-5 py-4">
      <h2 id="report-phones" className="text-base font-bold text-foreground">Animal em perigo? Ligue antes</h2>
      <ul className="mt-1 divide-y divide-border">
        {PHONES.map(({ number, who, when }) => (
          <li key={number}>
            <a href={`tel:${number.replace(/\D/g, '')}`} className="flex min-h-14 items-center gap-3 py-2 text-sm">
              <Phone className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">{who}</span>
                <span className="block text-muted-foreground">{when}</span>
              </span>
              <span className="shrink-0 text-base font-bold text-foreground">{number}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MyReports({ reports }) {
  if (!reports.length) return null;
  return (
    <section aria-labelledby="my-reports" className="space-y-3">
      <h2 id="my-reports" className="text-lg font-bold text-foreground">Suas denúncias</h2>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {reports.map((report) => {
          const [label, variant] = STATUS[report.status] || STATUS.pending;
          return (
            <li key={report.id}>
              <Link to={`${HOME}?ver=${report.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-foreground">{reportTitle(report)}</span>
                  <span className="block truncate text-muted-foreground">{report.description}</span>
                  <span className="block text-xs text-muted-foreground">{formatAuditDate(report.created_at)}</span>
                </span>
                <Badge variant={variant}>{label}</Badge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function CreateReport() {
  const t = useSiteText();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { data: reports = [], isFetching, isError, refetch } = useMyReports();
  const openId = params.get('ver');
  const open = reports.find((r) => r.id === openId);

  // Só o ?ver= muda: sem isto, quem envia continua no fim da página e não vê a confirmação.
  useEffect(() => { window.scrollTo(0, 0); }, [openId]);

  if (openId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 pb-12">
        {open && <ReportReceipt report={open} justSent={state?.justSent} onBack={() => navigate(HOME)} />}
        {!open && isFetching && <Skeleton className="h-96 w-full rounded-2xl" />}
        {!open && !isFetching && (
          <ErrorState title="Denúncia não encontrada" description="Confira a internet e tente de novo." onRetry={refetch} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 pb-12">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">{t('denuncia.titulo')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('denuncia.frase')}{' '}
          <Link to="/legislacao" className="text-foreground underline underline-offset-4 hover:text-primary">O que diz a lei</Link>
        </p>
      </header>
      <Phones />
      <ReportForm onSent={(id) => navigate(`${HOME}?ver=${id}`, { state: { justSent: true } })} />
      {isError ? <ErrorState title="Suas denúncias não carregaram" onRetry={refetch} /> : <MyReports reports={reports} />}
    </div>
  );
}
