/**
 * Formulário de um registro de pet (vacina, consulta, cuidado...), montado a
 * partir de petOpsConfigs. O mesmo no painel do abrigo e na página do pet.
 * Data no futuro já deixa o registro agendado: não há o que marcar.
 */
import { useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';
import { todayISO } from '@/core/utils/time';
import { petNumber } from '@/modules/pets/domain/petSummary';
import { applyScheduling, daysUntil } from '@/modules/shelter/domain/operational/petOpsScheduling';
import { centsToInput, toCents } from '@/modules/shelter/domain/store/products';

function toInput(field, value) {
  if (field.type === 'date') {
    const date = parseTimestamp(value);
    return date ? todayISO(date) : '';
  }
  return field.type === 'money' ? centsToInput(value) : String(value);
}

function initialValues(config, record) {
  return Object.fromEntries(config.fields.map((f) => {
    // Remédio de cadastro antigo guarda o nome em `medication`.
    const saved = record?.[f.name] ?? (f.name === 'name' ? record?.medication : null);
    if (saved != null) return [f.name, toInput(f, saved)];
    return [f.name, f.type === 'date' && f.required && !record ? todayISO() : f.defaultValue ?? ''];
  }));
}

function fieldError(field, text) {
  if (!text) return field.required ? 'Preencha este campo.' : null;
  if (field.minLength && text.length < field.minLength) return `Escreva pelo menos ${field.minLength} letras.`;
  if ((field.type === 'number' && !/^\d+$/.test(text)) || (field.type === 'money' && !/^\d[\d.,]*$/.test(text))) return 'Use só números.';
  return null;
}

function toValue(field, text) {
  if (field.type === 'money') return toCents(text);
  return field.type === 'number' ? Number(text) : text;
}

export function PetOpsForm({ config, pets = [], record = null, onSubmit, onCancel, submitting = false }) {
  const onlyPet = pets.length === 1 ? pets[0].id : '';
  const [petId, setPetId] = useState(record?._petId || onlyPet);
  const [values, setValues] = useState(() => initialValues(config, record));
  const [errors, setErrors] = useState({});

  const sortedPets = useMemo(
    () => [...pets].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR')),
    [pets],
  );

  const setField = (name, v) => {
    setValues((prev) => ({ ...prev, [name]: v }));
    setErrors((prev) => ({ ...prev, [name]: null }));
  };

  function handleSubmit(e) {
    e.preventDefault();
    const found = petId ? {} : { petId: 'Escolha o pet.' };
    const data = {};
    for (const f of config.fields) {
      const text = String(values[f.name] ?? '').trim();
      const error = fieldError(f, text);
      if (error) found[f.name] = error;
      else if (text) data[f.name] = toValue(f, text);
      // Vazio não entra no documento; se tinha valor e foi apagado, limpa.
      else if (record?.[f.name] != null) data[f.name] = null;
    }
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(petId, applyScheduling(data, config.dateField, record));
  }

  const date = parseTimestamp(values[config.dateField]);
  const control = (f) => {
    const id = `petops-${f.name}`;
    const common = { id, value: values[f.name], placeholder: f.placeholder, 'aria-invalid': Boolean(errors[f.name]) };
    if (f.type === 'select') {
      return (
        <Select value={values[f.name]} onValueChange={(v) => setField(f.name, v)}>
          <SelectTrigger id={id}><SelectValue placeholder="Escolha" /></SelectTrigger>
          <SelectContent>
            {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      );
    }
    const Control = f.type === 'textarea' ? Textarea : Input;
    const extra = f.type === 'textarea'
      ? { rows: 2 }
      : { type: f.type === 'date' ? 'date' : 'text', inputMode: { money: 'decimal', number: 'numeric' }[f.type] };
    return <Control {...common} {...extra} onChange={(e) => setField(f.name, e.target.value)} />;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {!onlyPet && (
        <FormField label="Pet" htmlFor="petops-pet" error={errors.petId} required>
          <Select value={petId} onValueChange={(v) => { setPetId(v); setErrors((prev) => ({ ...prev, petId: null })); }} disabled={Boolean(record)}>
            <SelectTrigger id="petops-pet"><SelectValue placeholder="Escolha o pet" /></SelectTrigger>
            <SelectContent>
              {sortedPets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name || p.title || 'Sem nome'}
                  <span className="ml-1.5 text-xs text-muted-foreground">{petNumber(p)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {config.fields.map((f, i) => (
          <FormField
            key={f.name}
            label={f.label}
            htmlFor={`petops-${f.name}`}
            error={errors[f.name]}
            required={f.required}
            className={cn((i === 0 || f.type === 'textarea') && 'sm:col-span-2')}
          >
            {control(f)}
          </FormField>
        ))}
      </div>

      {date && daysUntil(date) > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-secondary/60 p-3 text-sm text-foreground" role="status">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          A data ainda vai chegar, então fica como agendado. Quando fizer, é só marcar como feito.
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>Cancelar</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Salvando...' : 'Salvar'}</Button>
      </div>
    </form>
  );
}

/** O formulário em uma janela. `record` nulo é registro novo. */
export function PetOpsDialog({ config, pets, record, onClose, onSubmit, submitting }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{record ? `Editar: ${config.one.toLowerCase()}` : config.one}</DialogTitle>
          <DialogDescription>Só o que tem asterisco é obrigatório.</DialogDescription>
        </DialogHeader>
        <PetOpsForm config={config} pets={pets} record={record} onSubmit={onSubmit} onCancel={onClose} submitting={submitting} />
      </DialogContent>
    </Dialog>
  );
}
