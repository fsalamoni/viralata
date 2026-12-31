/** Banners de parceiros. `startDate` e `endDate` são dias (`2026-12-31`), sem hora nem fuso. */

export const BANNER_POSITIONS = Object.freeze({
  feed_inline: 'Lista de pets',
  pet_detail_inline: 'Página do pet',
  community_detail_inline: 'Página da comunidade',
});

export const SITUATION_LABELS = Object.freeze({
  active: 'No ar', scheduled: 'Agendado', ended: 'Encerrado', paused: 'Pausado',
});

/** Dia local em `AAAA-MM-DD`. */
export const dayOf = (date = new Date()) => date.toLocaleDateString('sv-SE');

/** O último dia vale até o fim. */
export function bannerSituation(banner, today = dayOf()) {
  if (banner.status !== 'active') return 'paused';
  if (banner.endDate && today > banner.endDate) return 'ended';
  if (banner.startDate && today < banner.startDate) return 'scheduled';
  return 'active';
}

/** Sorteia um banner da posição, sem repetir o último quando há outro. */
export function pickBanner(banners, position, lastId = null, random = Math.random) {
  const live = banners.filter((b) => b.position === position && bannerSituation(b) === 'active');
  const others = live.filter((b) => b.id !== lastId);
  const from = others.length ? others : live;
  return from[Math.floor(random() * from.length)] || null;
}

const text = (value) => String(value || '').trim();

export function parsePartner(input) {
  const partner = {
    name: text(input.name), contactEmail: text(input.contactEmail), contactPhone: text(input.contactPhone), notes: text(input.notes),
  };
  if (!partner.name) throw new Error('Escreva o nome do parceiro.');
  return partner;
}

export function parseBanner(input) {
  const banner = {
    imageUrl: text(input.imageUrl), imageUrlMobile: text(input.imageUrlMobile), alt: text(input.alt), linkUrl: text(input.linkUrl),
    position: input.position, startDate: input.startDate || null, endDate: input.endDate || null,
    status: input.status === 'paused' ? 'paused' : 'active',
  };
  if (!banner.imageUrl) throw new Error('Envie a imagem do banner.');
  if (!banner.alt) throw new Error('Escreva o que o banner diz.');
  if (!/^https?:\/\/\S+\.\S+$/i.test(banner.linkUrl)) throw new Error('O link precisa começar com https://');
  if (!BANNER_POSITIONS[banner.position]) throw new Error('Escolha onde o banner aparece.');
  if (banner.startDate && banner.endDate && banner.endDate < banner.startDate) throw new Error('O último dia vem antes do primeiro.');
  return banner;
}
