import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/core/lib/utils';
import {
  FORM_LIMITS, fieldOptions, normalizeForm,
} from '../domain/adoptionForm';

/** Perguntas configuradas por quem cadastrou o pet, sem diálogo nem envio. */
export function AdoptionFormFields({ form, answers, errors = {}, onAnswer }) {
  const { fields } = normalizeForm(form);
  return (
    <>
      {fields.map((field) => (
        <div key={field.id} className="space-y-1.5">
          <Label className="text-[13px]" htmlFor={field.id}>
            {field.label}
            {field.required && <span className="ml-1 text-destructive">*</span>}
          </Label>

          {field.type === 'long_text' && (
            <Textarea
              id={field.id}
            rows={3}
              maxLength={FORM_LIMITS.ANSWER_MAX}
              value={answers[field.id] || ''}
              onChange={(e) => onAnswer(field.id, e.target.value)}
              aria-invalid={Boolean(errors[field.id])}
              aria-describedby={errors[field.id] ? `${field.id}-error` : undefined}
            />
          )}

          {field.type === 'short_text' && (
            <Input
              id={field.id}
              maxLength={FORM_LIMITS.ANSWER_MAX}
              value={answers[field.id] || ''}
              onChange={(e) => onAnswer(field.id, e.target.value)}
              aria-invalid={Boolean(errors[field.id])}
              aria-describedby={errors[field.id] ? `${field.id}-error` : undefined}
            />
          )}

          {(field.type === 'yes_no' || field.type === 'single_choice') && (
            <div className="flex flex-wrap gap-2">
              {fieldOptions(field).map((opt) => {
                const active = answers[field.id] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                      onClick={() => onAnswer(field.id, opt)}
                    className={cn(
                      'rounded-full border-2 px-4 py-1.5 text-[13px] font-bold transition-colors',
                      active
                        ? 'border-primary bg-primary/[0.08] text-[hsl(14,55%,26%)]'
                        : 'border-border bg-card text-foreground/75 hover:border-primary/40',
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {errors[field.id] && (
            <p id={`${field.id}-error`} className="text-xs text-destructive flex items-center gap-1" role="alert">
              {errors[field.id]}
            </p>
          )}
        </div>
      ))}
    </>
  );
}
