/** Denúncias: textos que quem denuncia e a administração veem iguais. */
const CONTENT_LABEL = { pet: 'Anúncio de', post: 'Publicação de', topic: 'Tópico de', comment: 'Comentário de', message: 'Mensagem de' };

export const MAX_REPORT_PHOTOS = 5;

/** Código curto para citar a denúncia numa conversa. O id inteiro não cabe num papel. */
export const reportCode = (id) => String(id || '').slice(0, 8).toUpperCase();

/** "Anúncio de Mel", ou "Maus-tratos" quando não é sobre um conteúdo da plataforma. */
export function reportTitle({ type, target_name: name } = {}) {
  const label = CONTENT_LABEL[type];
  return label ? `${label} ${name || 'sem nome'}` : 'Maus-tratos';
}

export function reportMapUrl({ latitude, longitude } = {}) {
  return latitude && longitude
    ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
    : null;
}
