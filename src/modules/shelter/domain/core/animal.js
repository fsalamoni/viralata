/**
 * Domínio: Animal (núcleo do sistema de gestão do abrigo).
 *
 * Define o "Cadastro Único" do animal — a parte que segue o animal
 * independentemente do abrigo (Fase 1). Os dados clínicos, operacionais e
 * legais vivem em sub-coleções e são *tenant-specific* (veja seção 11.1 do
 * docs/SHELTER_MGMT_ROADMAP.md).
 *
 * Princípios:
 * 1. Append-only: nunca deletar/renomear campo. Migrações sempre aditivas.
 * 2. Soft-delete: nunca apagar; marcar `deleted_at`. Hardware purge em 30d.
 * 3. Backward-compat: campos novos são opcionais; leitores toleram ausência.
 * 4. Defesa em profundidade: schema aqui + service + Firestore rules.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 1 + § 11.1 (multi-tenant)
 */

// ─── Enums ──────────────────────────────────────────────────────────────

/**
 * Localização física ATUAL do animal (interno do abrigo). Diferente do
 * `status` (disponível/adotado): descreve ONDE o animal está agora.
 */
export const CURRENT_LOCATIONS = Object.freeze([
  'shelter',    // Em abrigo
  'foster',     // Em lar temporário
  'clinic',     // Em clínica veterinária
  'transport',  // Em transporte
  'unknown',    // Paradeiro desconhecido
  'other',      // Outros (detalhar em current_location_notes)
]);

/** Rótulos PT-BR das localizações atuais. */
export const CURRENT_LOCATION_LABELS = Object.freeze({
  shelter: 'Em abrigo',
  foster: 'Em lar temporário',
  clinic: 'Em clínica',
  transport: 'Em transporte',
  unknown: 'Paradeiro desconhecido',
  other: 'Outros',
});

// ─── Schemas Zod (validação client + service) ───────────────────────────

// ─── Helpers ────────────────────────────────────────────────────────────

/**
 * Indica se o pet tem um perfil de abrigo preenchido (≥1 campo
 * significativo). Usado para esconder/mostrar a aba "Cadastro".
 */
export function hasShelterProfile(pet) {
  if (!pet) return false;
  return Boolean(
    pet.rescue_number ||
    pet.rescue_date ||
    pet.rescue_by_uid ||
    pet.microchip_id ||
    pet.intake_type ||
    pet.current_location ||
    pet.shelter_owner_club_id,
  );
}

// ─── Número de resgate (sequencial por abrigo/espécie/ano) ───────────────

/**
 * Código de espécie de 1 letra para o número de resgate (ex: C para cão).
 * Normaliza acentos/caixa. Default 'A' (animal) para espécies desconhecidas.
 * @param {string} species
 * @returns {string} 1 letra maiúscula
 */
export function speciesRescueCode(species) {
  const s = String(species || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase();
  if (!s) return 'A';
  // Gato/cat/felino ANTES de cão: 'cat' (inglês) começa com 'ca' e cairia no
  // ramo do cachorro por engano.
  if (s === 'cat' || s.startsWith('ga') || s.startsWith('fel')) return 'G';  // gato/cat/felino
  if (s === 'dog' || s.startsWith('ca') || s.startsWith('cão')) return 'C';  // cão/cachorro/dog
  return s[0].toUpperCase();
}

/**
 * Formata o número de resgate: `${code}-${seq(5)}/${YY}` → "C-00001/26".
 * @param {string} code letra da espécie
 * @param {number} seq sequência (>=1)
 * @param {number|Date|string} year ano do resgate (default: ano atual)
 * @returns {string}
 */
export function formatRescueNumber(code, seq, year = new Date()) {
  const y = year instanceof Date
    ? year.getFullYear()
    : (typeof year === 'string' ? new Date(year).getFullYear() : Number(year));
  const yy = String(y % 100).padStart(2, '0');
  const n = String(Math.max(1, Number(seq) || 1)).padStart(5, '0');
  return `${code}-${n}/${yy}`;
}

/**
 * Dias que o animal está no abrigo: da data de resgate/entrada até hoje —
 * ou até a data do status, se já saiu (adotado/óbito). Retorna null sem data
 * de referência.
 * @param {object} pet
 * @param {Date} [now]
 * @returns {number|null}
 */
export function daysInShelter(pet, now = new Date()) {
  if (!pet) return null;
  const startIso = pet.rescue_date || pet.created_at_iso || null;
  if (!startIso) return null;
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return null;
  const left = pet.status === 'adopted' || pet.deceased_at
    ? new Date(pet.status_changed_at || pet.deceased_at || now)
    : now;
  const end = Number.isNaN(left.getTime()) ? now : left;
  const ms = end.getTime() - start.getTime();
  if (ms < 0) return 0;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

