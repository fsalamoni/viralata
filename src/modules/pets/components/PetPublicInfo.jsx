/**
 * O que o público lê sobre o pet. A página pública e o Resumo de quem cuida usam
 * as mesmas peças: quem edita vê exatamente o que a família vai ver.
 */
import { Check, CircleHelp, FileText, House, X } from 'lucide-react';
import { petCare, petDisplayName, petFacts, petHomeNeeds } from '../domain/petSummary';
import { PetTemperament } from './PetTemperament';
import PublicHealthRecord from './PublicHealthRecord';

export function Section({ title, children }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="mb-3 text-lg font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const KIND_ICON = { yes: Check, no: X, need: House, unknown: CircleHelp };

/** O ícone acompanha o texto: quem não vê a cor entende igual. */
function CheckList({ items }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map(({ kind, text }) => {
        const Icon = KIND_ICON[kind];
        return (
          <li key={text} className="flex items-start gap-2.5 text-sm text-foreground">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${kind === 'yes' ? 'text-accent' : 'text-muted-foreground'}`} aria-hidden="true" />
            {text}
          </li>
        );
      })}
    </ul>
  );
}

/** Pares de rótulo e valor em quadros. */
export function FactGrid({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0 rounded-2xl bg-secondary/60 px-3.5 py-2.5">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="break-words font-bold text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const PetFacts = ({ pet }) => <FactGrid items={petFacts(pet)} />;

/** História, saúde e a casa de que o pet precisa. */
export function PetPublicInfo({ pet }) {
  const needs = petHomeNeeds(pet);
  return (
    <>
      {(pet.description || pet.temperament?.length > 0) && (
        <Section title={`Sobre ${petDisplayName(pet)}`}>
          {pet.description && <p className="whitespace-pre-line break-words leading-relaxed text-foreground/90">{pet.description}</p>}
          <PetTemperament traits={pet.temperament} className="mt-3" />
        </Section>
      )}

      <Section title="Saúde">
        <CheckList items={petCare(pet)} />
        {pet.health_notes && <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">{pet.health_notes}</p>}
        {pet.special_needs && (
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-secondary/60 p-3.5 text-sm text-foreground">
            <strong>Precisa de cuidado especial:</strong> {pet.special_needs}
          </p>
        )}
        <PublicHealthRecord petId={pet.id} />
      </Section>

      {(needs.length > 0 || pet.adoption_requirements || pet.adoption_form_url) && (
        <Section title="A casa certa">
          <CheckList items={needs} />
          {pet.adoption_requirements && <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">{pet.adoption_requirements}</p>}
          {pet.adoption_form_url && (
            <a
              href={pet.adoption_form_url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
            >
              <FileText className="h-4 w-4" aria-hidden="true" /> Formulário que o responsável também pede
            </a>
          )}
        </Section>
      )}
    </>
  );
}
