import { ArrowLeft, CheckCircle2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatAuditDate } from '@/core/services/auditService';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { reportCode, reportMapUrl, reportTitle } from '../domain/report';

/** Documento da denúncia, para guardar ou levar à delegacia. No papel sai só o #print-area. */
export default function ReportReceipt({ report, justSent, onBack }) {
  const { user } = useAuth();
  const mapUrl = reportMapUrl(report);
  const facts = [
    ['Código', reportCode(report.id)],
    ['Enviada em', formatAuditDate(report.created_at)],
    ['Quem denuncia', report.reporter_name],
    ['E-mail', user?.email],
    ['Local', report.address],
    ['No mapa', mapUrl && (
      <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
        {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
      </a>
    )],
  ].filter(([, value]) => value);

  return (
    <div className="space-y-4">
      {justSent && (
        <div role="status" className="flex gap-3 rounded-2xl border border-border bg-card p-5">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <h2 className="text-base font-bold text-foreground">Denúncia enviada</h2>
            <p className="text-muted-foreground">
              A administração da Viralata vai analisar, e o andamento aparece em Suas denúncias.
              Para a polícia investigar, leve o documento abaixo a uma delegacia.
            </p>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" className="-ml-2 text-muted-foreground" onClick={onBack}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />Voltar
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" aria-hidden="true" />Imprimir ou salvar em PDF
        </Button>
      </div>

      <article id="print-area" data-testid="report-document" className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-8">
        <h1 className="text-xl font-bold text-foreground">
          {report.type ? `Denúncia: ${reportTitle(report)}` : 'Denúncia de maus-tratos a animais'}
        </h1>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 break-words">
              <dt className="inline text-muted-foreground">{label}: </dt>
              <dd className="inline font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <section className="space-y-1">
          <h2 className="text-base font-bold text-foreground">O que foi relatado</h2>
          {report.excerpt && <blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3 text-sm text-muted-foreground">{report.excerpt}</blockquote>}
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">{report.description}</p>
        </section>
        {report.photo_urls?.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-base font-bold text-foreground">Fotos</h2>
            <div className="grid grid-cols-2 gap-3">
              {report.photo_urls.map((url, i) => (
                <img key={url} src={url} alt={`Foto ${i + 1} da denúncia`} className="max-h-80 w-full break-inside-avoid rounded-xl border border-border object-contain" />
              ))}
            </div>
          </section>
        )}
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">Registrada na plataforma Viralata, viralata.web.app.</p>
      </article>
    </div>
  );
}
