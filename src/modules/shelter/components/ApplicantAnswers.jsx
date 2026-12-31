/**
 * Respostas de quem quer adotar, em linguagem de quem vai decidir. Usado no
 * painel do abrigo e na lista de interessados de um tutor.
 */
import React from 'react';
import { describeApplicantForm } from '@/modules/shelter/domain/operational/adoption';
import { summarizeAnswers } from '@/modules/pets/domain/adoptionForm';

export default function ApplicantAnswers({ form, petForm, formAnswers }) {
  const rows = [
    ...describeApplicantForm(form),
    ...(formAnswers ? summarizeAnswers(petForm, formAnswers) : []),
  ];
  if (!form?.reason_to_adopt && rows.length === 0) return null;

  return (
    <div className="space-y-3 text-sm">
      {form?.reason_to_adopt && (
        <div>
          <p className="font-semibold text-foreground">Por que quer adotar</p>
          <p className="whitespace-pre-line break-words text-muted-foreground">{form.reason_to_adopt}</p>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.id || row.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className="break-words text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
