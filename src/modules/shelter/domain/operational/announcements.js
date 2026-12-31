/**
 * Comunicado por público (SHELTER_ANNOUNCEMENTS_V1): o abrigo escolhe para quem
 * falar e o aviso chega no sino do app. Só gente que já tem vínculo com ele.
 */
import { z } from 'zod';

export const AUDIENCES = Object.freeze([
  ['members', 'Equipe e membros'],
  ['volunteers', 'Voluntários ativos'],
  ['fosters', 'Lares temporários em andamento'],
  ['adopters', 'Quem já adotou aqui'],
  ['godparents', 'Padrinhos'],
]);

export const AUDIENCE_LABELS = Object.freeze(Object.fromEntries(AUDIENCES));

export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Escreva um título.').max(80, 'O título pode ter até 80 letras.'),
  message: z.string().trim().min(5, 'Escreva a mensagem.').max(300, 'A mensagem pode ter até 300 letras.'),
  audiences: z.array(z.enum(Object.keys(AUDIENCE_LABELS))).min(1, 'Escolha para quem enviar.'),
});

/** Pessoas dos públicos escolhidos, sem repetir e sem quem está enviando. */
export function recipientsOf(people = {}, audiences = [], senderUid = null) {
  const ids = new Set(audiences.flatMap((a) => people[a] || []).filter(Boolean));
  ids.delete(senderUid);
  return [...ids];
}

export const peopleLabel = (n) => (n === 1 ? '1 pessoa' : `${n} pessoas`);
