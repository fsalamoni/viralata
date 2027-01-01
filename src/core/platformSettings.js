import { EMPTY_APPEARANCE, normalizeAppearance } from '@/core/domain/appearance';
import { DEFAULT_ROLES, normalizeRoles } from '@/core/domain/roles';
import { DEFAULT_FEATURE_FLAGS, normalizeFeatureFlags } from '@/core/featureFlags';

export const PLATFORM_SETTINGS_DEFAULTS = Object.freeze({
  feature_flags: { ...DEFAULT_FEATURE_FLAGS },
  ui_labels: {
    header_create_pet_cta: '+ Cadastrar Pet',
    mobile_create_pet_cta: 'Cadastrar',
  },
  ui_text: {
    feed_hero_description: 'Conheça um pet de cada vez ou veja a lista completa logo abaixo.',
  },
  operational_limits: {
    notifications_dropdown_limit: 30,
    admin_notifications_limit: 200,
  },
  appearance: EMPTY_APPEARANCE,
  roles: DEFAULT_ROLES,
});
const DEFAULT_TEXT_LIMIT = 240;

const UI_LABEL_LIMITS = Object.freeze({
  header_create_pet_cta: 48,
  mobile_create_pet_cta: 24,
});

const UI_TEXT_LIMITS = Object.freeze({
  feed_hero_description: 320,
});

function normalizeTextField(raw, fallback, maxLength) {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function normalizeTextMap(raw, defaults, limits) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [
      key,
      normalizeTextField(source[key], fallback, limits[key] || DEFAULT_TEXT_LIMIT),
    ]),
  );
}

function clampNumber(raw, fallback, min, max) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

export function normalizeOperationalLimits(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    notifications_dropdown_limit: clampNumber(
      source.notifications_dropdown_limit,
      PLATFORM_SETTINGS_DEFAULTS.operational_limits.notifications_dropdown_limit,
      5,
      50,
    ),
    admin_notifications_limit: clampNumber(
      source.admin_notifications_limit,
      PLATFORM_SETTINGS_DEFAULTS.operational_limits.admin_notifications_limit,
      50,
      500,
    ),
  };
}

export function normalizePlatformSettings(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    feature_flags: normalizeFeatureFlags(source.feature_flags),
    ui_labels: normalizeTextMap(source.ui_labels, PLATFORM_SETTINGS_DEFAULTS.ui_labels, UI_LABEL_LIMITS),
    ui_text: normalizeTextMap(source.ui_text, PLATFORM_SETTINGS_DEFAULTS.ui_text, UI_TEXT_LIMITS),
    operational_limits: normalizeOperationalLimits(source.operational_limits),
    appearance: normalizeAppearance(source.appearance),
    roles: normalizeRoles(source.roles),
  };
}
