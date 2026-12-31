/**
 * Linha do tempo de um pet: o que aconteceu com ele, do mais novo para o mais antigo.
 *
 * Vacina, consulta e afins entram pela data em que aconteceram (agendado e
 * atrasado ficam de fora, porque ainda não aconteceram). Das alterações entram
 * só edições e exclusões: a criação já aparece como o próprio registro.
 */
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';
import { effectiveDate, recordStatus } from '@/modules/shelter/domain/operational/petOpsScheduling';
import { parseTimestamp } from '@/core/utils/timestamp';
import { STATUS_LABEL } from './petSummary';

/** Começo do nome da ação no histórico de alterações → tipo de registro. */
const LOG_KINDS = {
  vet_visit: 'vet_visits', treatment: 'treatments', care_log: 'care_log', medication: 'medications',
  devolution: 'devolutions', adopter_history: 'adopters_history', health_record: 'health_records',
};

const FIELD_LABELS = {
  name: 'nome', title: 'título', photos: 'fotos', photo_focus: 'enquadramento das fotos', description: 'história', species: 'espécie',
  size: 'porte', age_group: 'idade', apparent_age_years: 'idade', birth_date: 'nascimento', gender: 'sexo', breed: 'raça',
  energy_level: 'energia', temperament: 'temperamento', vaccinated: 'vacinação', neutered: 'castração', dewormed: 'vermifugação',
  health_notes: 'observações de saúde', special_needs: 'necessidades especiais', microchip: 'microchip', national_pet_id: 'RG do pet',
  city: 'cidade', state: 'estado', adoption_requirements: 'requisitos para adoção', adoption_form: 'formulário de adoção',
  adoption_form_url: 'formulário de adoção', good_with_kids: 'convivência', good_with_dogs: 'convivência', good_with_cats: 'convivência',
  needs_yard: 'o que a casa precisa ter', needs_screened_apt: 'o que a casa precisa ter', rescue_photos: 'fotos do resgate',
  current_location: 'onde está', current_location_notes: 'onde está', legal_process_number: 'processo judicial',
  observations: 'observações internas', shelter_internal_id: 'número de controle',
};

/** Até aqui dá para listar os campos; acima disso a frase vira uma parede de texto. */
const MAX_FIELDS = 5;

function changedText(fields = []) {
  const labels = [...new Set(fields.map((f) => FIELD_LABELS[f] || (/^(rescue_|intake_|asilomar_)/.test(f) ? 'dados do resgate' : null)).filter(Boolean))];
  if (labels.length === 0) return null;
  return labels.length > MAX_FIELDS ? 'Vários dados do cadastro.' : `Mudou: ${labels.join(', ')}.`;
}

function logEvent(log) {
  const deleted = log.action?.endsWith('_deleted');
  if (!deleted && !log.action?.endsWith('_updated')) return null;
  const base = { id: `log-${log.id}`, date: parseTimestamp(log.created_at), timed: true, who: log.actor_name, icon: deleted ? 'deleted' : 'edited' };
  if (log.action === 'pet_updated') {
    const status = STATUS_LABEL[log.details?.status];
    if (status) return { ...base, icon: 'status', title: `Situação: ${status}` };
    const text = changedText(log.details?.changed_fields);
    return text && { ...base, title: 'Cadastro atualizado', text };
  }
  if (log.action === 'note_deleted') return { ...base, title: 'Anotação excluída' };
  const config = PET_OPS_CONFIGS[LOG_KINDS[log.action.replace(/_(updated|deleted)$/, '')]];
  return config && { ...base, title: `${config.one}: registro ${deleted ? 'excluído' : 'corrigido'}` };
}

/** Eventos que os outros módulos do abrigo gravam. Saúde fica de fora: já vem dos registros. */
function shelterEvent(ev) {
  const d = ev.data || {};
  const [icon, title, text] = {
    status_change: ['status', `Situação: ${STATUS_LABEL[d.to_status] || d.to_status}`, d.reason],
    adoption: ['status', `Adoção: ${d.adopter_name || 'adotante'}`, d.exhibition_title],
    foster_start: ['shelter', `Lar temporário: ${d.foster_name || 'começou'}`, d.exhibition_title],
    note: ['shelter', 'Registro do abrigo', d.text],
  }[ev.type] || [];
  return title && { id: `event-${ev.id}`, icon, date: parseTimestamp(ev.event_date), timed: true, title, text, who: ev.recorded_by_name };
}

export function buildPetTimeline({ pet, records = {}, logs = [], notes = [], events = [], now = new Date() }) {
  const happened = Object.entries(records).flatMap(([kind, rows]) => {
    const { one, name, details, dateField } = PET_OPS_CONFIGS[kind];
    return rows
      .filter((r) => ['done', 'ongoing'].includes(recordStatus(r, now, dateField)))
      .map((r) => ({
        id: `${kind}-${r.id}`,
        icon: kind,
        date: parseTimestamp(r[dateField]) ?? effectiveDate(r, dateField) ?? parseTimestamp(r.created_at),
        title: [one, name(r)].filter(Boolean).join(': '),
        text: details(r).filter(Boolean).join(' · '),
        who: r.created_by_name,
      }));
  });
  return [
    ...happened,
    ...logs.map(logEvent),
    ...events.map(shelterEvent),
    ...notes.map((n) => ({ id: `note-${n.id}`, icon: 'note', date: parseTimestamp(n.created_at), timed: true, title: 'Anotação', text: n.text, who: n.author_name })),
    pet?.created_at && { id: 'created', icon: 'created', date: parseTimestamp(pet.created_at), timed: true, title: 'Pet cadastrado', who: pet.created_by_name },
  ].filter((e) => e?.date).sort((a, b) => b.date - a.date);
}
