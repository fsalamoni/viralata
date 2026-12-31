/** Documentos publicados do abrigo, para quem visita a página dele ou pede adoção. */
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { documentPath } from '../domain/documents/shelterDocuments';
import { usePublishedDocuments } from '../hooks/useShelterDocuments';

export function ShelterDocumentLinks({ clubId }) {
  const docs = usePublishedDocuments(clubId);
  if (!docs.length) return null;
  return (
    <section className="pt-2 sm:pt-3">
      <h2 className="mb-3 text-lg font-bold text-foreground sm:text-xl">Regras e orientações</h2>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {docs.map((d) => (
          <li key={d.id}>
            <Link to={documentPath(clubId, d.id)} className="flex min-h-[52px] items-center gap-3 px-4 py-3 text-sm font-medium text-foreground hover:text-primary">
              <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words">{d.title}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** No pedido de adoção o texto abre ali mesmo, para a pessoa não sair do formulário. */
export function AdoptionReading({ clubId }) {
  const docs = usePublishedDocuments(clubId).filter((d) => d.for_adopters);
  if (!docs.length) return null;
  return (
    <section className="mb-5 rounded-2xl border border-border bg-card" aria-labelledby="adoption-reading">
      <h2 id="adoption-reading" className="px-5 pt-5 text-base font-bold text-foreground sm:px-6">Leia antes de pedir</h2>
      <div className="divide-y divide-border px-5 pb-2 sm:px-6">
        {docs.map((d) => (
          <details key={d.id} open={docs.length === 1} className="group py-3">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
              {d.title}
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="whitespace-pre-line break-words pb-2 text-sm leading-relaxed text-muted-foreground">{d.body}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
