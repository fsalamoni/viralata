/**
 * Funções e permissões que a administração da plataforma configura (flag `admin_roles_v1`):
 * os cargos-modelo da equipe dos abrigos e quem pode criar abrigo e comunidade.
 *
 * Cargo é só um atalho: marca de uma vez as permissões de sempre, e é nelas que
 * as rules confiam. Mudar um cargo não mexe em quem já o recebeu.
 */
const KEYS = Object.freeze(['animals', 'volunteers', 'feed', 'donations', 'finance']);

export const PRESET_LIMIT = Object.freeze({ count: 10, label: 40, description: 160 });

export const DEFAULT_ROLES = Object.freeze({
  presets: [
    { id: 'adocoes', label: 'Adoções', description: 'Cuida dos pets, responde quem escreve e acompanha cada pedido.', permissions: ['animals', 'feed'] },
    { id: 'cuidados', label: 'Cuidados', description: 'Cuida dos pets, da saúde e da rotina, sem falar pelo abrigo.', permissions: ['animals'] },
    { id: 'voluntarios', label: 'Voluntários', description: 'Organiza quem ajuda e anota a presença.', permissions: ['volunteers'] },
    { id: 'comunicacao', label: 'Comunicação', description: 'Publica no mural e responde quem escreve para o abrigo.', permissions: ['feed'] },
    { id: 'financeiro', label: 'Financeiro', description: 'Cuida das doações e da prestação de contas.', permissions: ['donations', 'finance'] },
  ],
  open: { clubs: true, communities: true },
});

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Só o que se conhece. Cargo sem nome ou sem nenhuma permissão não entra. */
export function normalizeRoles(raw) {
  const { presets, open } = raw && typeof raw === 'object' ? raw : {};
  const seen = new Set();
  return {
    presets: !Array.isArray(presets) ? DEFAULT_ROLES.presets : presets
      .map((p) => ({
        id: text(p?.id, 40),
        label: text(p?.label, PRESET_LIMIT.label),
        description: text(p?.description, PRESET_LIMIT.description),
        permissions: KEYS.filter((key) => Array.isArray(p?.permissions) && p.permissions.includes(key)),
      }))
      .filter((p) => p.id && p.label && p.permissions.length && !seen.has(p.id) && seen.add(p.id))
      .slice(0, PRESET_LIMIT.count),
    open: { clubs: open?.clubs !== false, communities: open?.communities !== false },
  };
}

/** O cargo que dá exatamente estas permissões, se houver. */
export const presetOf = (presets, permissions = {}) => presets.find((p) => KEYS.every((key) => p.permissions.includes(key) === Boolean(permissions[key])));

/** As permissões da pessoa depois de receber o cargo. O que não é de cargo fica como está. */
export const withPreset = (preset, permissions = {}) => ({ ...permissions, ...Object.fromEntries(KEYS.map((key) => [key, preset.permissions.includes(key)])) });

/** Tudo o que alguém pode ser aqui: o que faz e de onde vem a função. */
export const FUNCTIONS = Object.freeze([
  ['Conta', 'Conversa, participa de eventos e segue abrigos.', 'Toda pessoa que entra. As outras funções se somam a ela.'],
  ['Adotante', 'Vê os pets, guarda favoritos e pede para adotar.', 'Cada um liga e desliga em Preferências.'],
  ['Voluntário', 'Ajuda abrigos em mutirões, feiras e na rotina.', 'A pessoa se oferece e o abrigo aceita.'],
  ['Equipe do abrigo', 'Cuida só dos assuntos que foram liberados para ela.', 'Por convite, código ou pedido. Quem administra o abrigo diz o que pode.'],
  ['Administração do abrigo', 'Pode tudo no abrigo, inclusive mudar a equipe.', 'Quem cadastrou o abrigo e quem ele escolher.'],
  ['Participante de comunidade', 'Conversa, responde e confirma presença nos eventos.', 'Entra pela página da comunidade ou por convite.'],
  ['Administração da comunidade', 'Cuida de pessoas, convites, mural e eventos.', 'Quem criou a comunidade e quem ele escolher.'],
  ['Administração da plataforma', 'Configura tudo. Só entra em lugar dos outros com motivo registrado.', 'Só o dono da plataforma.'],
]);
