/**
 * Termo de adoção assinado pelos dois lados, pronto para imprimir ou salvar em
 * PDF pelo navegador. Rota: `/adocoes/:clubId/:applicationId/termo`.
 */
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState, isOffline } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import {
  ADOPTION_TERMS_TEXT, isCurrentAdoptionTermsVersion,
} from '@/modules/shelter/domain/legal/adoptionTerms';
import { useApplication } from '@/modules/shelter/hooks/useAdoptionApplications';

const dateTime = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export default function AdoptionTerm() {
  const { clubId, applicationId } = useParams();
  const wrapperClass = useArenaPageClasses('arena-page mx-auto w-full max-w-3xl px-4 py-6 sm:px-6');
  const { data: app, isLoading, error, refetch } = useApplication(clubId, applicationId);
  const { data: club } = useClub(clubId);

  if (isLoading) return <div className={wrapperClass}><Skeleton className="h-96 w-full rounded-2xl" /></div>;

  if (isOffline(error)) {
    return <div className={wrapperClass}><ErrorState title="Não foi possível abrir o termo" description="Confira a internet e tente de novo." onRetry={refetch} /></div>;
  }

  if (!app?.terms_accepted_at) {
    return (
      <div className={wrapperClass}>
        <EmptyState
          icon={FileText}
          title="Termo não encontrado"
          description="Este pedido não tem termo assinado, ou você não tem acesso a ele."
          action={<Button asChild variant="outline"><Link to="/meu-painel">Minhas adoções</Link></Button>}
        />
      </div>
    );
  }

  const signatures = [
    { role: 'Quem adota', name: app.signature_text, at: app.terms_accepted_at },
    { role: `Pelo abrigo${club?.name ? ` ${club.name}` : ''}`, name: app.shelter_signature_text, at: app.shelter_signed_at },
  ];

  return (
    <div className={wrapperClass}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link to={`/adocoes/${clubId}/${applicationId}`}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />Voltar ao pedido</Link>
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />Imprimir ou salvar em PDF
        </Button>
      </div>

      <article id="print-area" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <h1 className="text-xl font-bold text-foreground">Termo de adoção de {app.pet_name || 'pet'}</h1>
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline text-muted-foreground">Quem adota: </dt><dd className="inline font-medium">{app.applicant_form?.full_name || app.signature_text}</dd></div>
          {club?.name && <div><dt className="inline text-muted-foreground">Abrigo: </dt><dd className="inline font-medium">{club.name}</dd></div>}
          {app.delivered_at && <div><dt className="inline text-muted-foreground">Entrega: </dt><dd className="inline font-medium">{new Date(app.delivered_at).toLocaleDateString('pt-BR')}</dd></div>}
          <div><dt className="inline text-muted-foreground">Versão do termo: </dt><dd className="inline font-medium">{app.terms_version}</dd></div>
        </dl>

        {isCurrentAdoptionTermsVersion(app.terms_version) ? (
          <pre className="mt-6 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-foreground">{ADOPTION_TERMS_TEXT}</pre>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">O texto da versão {app.terms_version} não está mais disponível nesta página.</p>
        )}

        <h2 className="mt-8 text-base font-bold text-foreground">Assinaturas eletrônicas</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {signatures.map((s) => (
            <div key={s.role} className="break-inside-avoid rounded-xl border border-border p-4">
              <p className="text-xs text-muted-foreground">{s.role}</p>
              {s.at ? (
                <>
                  <p className="mt-1 break-words font-serif text-lg italic text-foreground">{s.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{dateTime(s.at)}</p>
                </>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">Assina na entrega do pet.</p>
              )}
            </div>
          ))}
        </div>
        {app.document_hash && (
          <p className="mt-4 break-all text-xs text-muted-foreground">Código de verificação do texto assinado: {app.document_hash}</p>
        )}
      </article>
    </div>
  );
}
