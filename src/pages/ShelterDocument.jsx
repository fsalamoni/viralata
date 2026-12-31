/** Página pública de um documento do abrigo: ler, compartilhar e imprimir. */
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Printer } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import Seo from '@/components/Seo';
import { SocialShare } from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { documentPath } from '@/modules/shelter/domain/documents/shelterDocuments';
import { useDocument } from '@/modules/shelter/hooks/useShelterDocuments';

export default function ShelterDocument() {
  const { orgId, docId } = useParams();
  const { data: club } = useClub(orgId);
  const { data: document, isLoading, isError, refetch } = useDocument(orgId, docId);
  const back = (
    <Button asChild variant="ghost" className="-ml-2 text-muted-foreground">
      <Link to={`/organizacoes/${orgId}`}><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {club?.name || 'Página do abrigo'}</Link>
    </Button>
  );

  let content;
  if (isLoading) content = <Skeleton className="h-80 rounded-2xl" />;
  else if (isError) content = <ErrorState title="Não foi possível abrir o documento" onRetry={refetch} />;
  else if (!document) {
    content = (
      <EmptyState
        icon={FileText}
        title="Documento não encontrado"
        description="O abrigo pode ter tirado este documento do ar."
        action={<Button asChild><Link to={`/organizacoes/${orgId}`}>Ver a página do abrigo</Link></Button>}
      />
    );
  } else {
    content = (
      <>
        <Seo title={club ? `${document.title}, ${club.name}` : document.title} description={document.body.slice(0, 160)} />
        <article id="print-area" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
          <h1 className="break-words text-2xl font-extrabold text-foreground sm:text-3xl">{document.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[club?.name, `atualizado em ${new Date(document.updated_at_ms).toLocaleDateString('pt-BR', { dateStyle: 'long' })}`].filter(Boolean).join(', ')}
          </p>
          <p className="mt-6 whitespace-pre-line break-words text-base leading-relaxed text-foreground">{document.body}</p>
        </article>
        <div className="flex flex-wrap gap-2">
          {document.published && <SocialShare path={documentPath(orgId, docId)} title={document.title} />}
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Imprimir ou salvar em PDF</Button>
        </div>
      </>
    );
  }

  return <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">{back}{content}</div>;
}
