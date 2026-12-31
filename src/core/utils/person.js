/**
 * Nome que acompanha o que a pessoa escreve ou pede. Nunca o e-mail: quem lê
 * uma publicação, um comentário ou um pedido não precisa dele.
 */
export function personName(user, profile, fallback = 'Participante') {
  return profile?.platform_name || profile?.full_name || user?.displayName || fallback;
}

/** Autoria gravada junto da publicação, do comentário ou da conversa. */
export function authorFields(user, profile, fallback) {
  return {
    author_id: user.uid,
    author_name: personName(user, profile, fallback),
    author_photo: profile?.photo_url || user.photoURL || '',
  };
}
