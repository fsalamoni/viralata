export const COMMUNITY_COLLECTION = 'communities';

export const COMMUNITY_VISIBILITY = Object.freeze({
  PUBLIC: 'public',
  HIDDEN: 'hidden',
});

export const COMMUNITY_VISIBILITY_LABELS = Object.freeze({
  [COMMUNITY_VISIBILITY.PUBLIC]: 'Aparece na lista de comunidades',
  [COMMUNITY_VISIBILITY.HIDDEN]: 'Só abre quem tem o link',
});

export function normalizeCommunityVisibility(value) {
  return value === COMMUNITY_VISIBILITY.HIDDEN
    ? COMMUNITY_VISIBILITY.HIDDEN
    : COMMUNITY_VISIBILITY.PUBLIC;
}

export const COMMUNITY_ROLE = Object.freeze({
  ADMIN: 'admin',
  MEMBER: 'member',
});

/** Tarefas que a administração pode dar a um participante comum. */
export const COMMUNITY_PERMISSION = Object.freeze({
  FEED: 'feed',
  EVENTS: 'events',
});

export const COMMUNITY_PERMISSION_LABELS = Object.freeze({
  [COMMUNITY_PERMISSION.FEED]: 'Publicar no mural',
  [COMMUNITY_PERMISSION.EVENTS]: 'Marcar e editar eventos',
});

/** RSVP para eventos de comunidade (going / maybe / not_going). */
export const COMMUNITY_EVENT_RSVP = Object.freeze({
  GOING: 'going',
  MAYBE: 'maybe',
  NOT_GOING: 'not_going',
});
