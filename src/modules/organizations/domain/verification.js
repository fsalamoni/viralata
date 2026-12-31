/** Selo de abrigo verificado (flag SHELTER_VERIFIED_V1). */
import { z } from 'zod';

export const verificationSchema = z.object({
  responsible: z.string().trim().min(3, 'Diga quem responde pelo abrigo.').max(80, 'Nome com até 80 letras.'),
  proof: z.string().trim()
    .min(20, 'Conte como podemos conferir: site, rede social, veterinário que atende, telefone.')
    .max(1000, 'Use até 1000 letras.'),
});

export const refusalSchema = z.string().trim()
  .min(10, 'Explique o motivo, para o abrigo saber o que corrigir.').max(300, 'Use até 300 letras.');

const clean = (value) => String(value ?? '').trim();

/** O que foi conferido. O selo vale só para este nome e este CNPJ. */
export const verifiedIdentity = (club) => ({ club_name: clean(club?.name), cnpj: clean(club?.cnpj) });

/** Mudou nome ou CNPJ depois da conferência, o selo some até conferir de novo. */
export function isVerified(club, record) {
  if (!club?.id || record?.club_id !== club.id) return false;
  const now = verifiedIdentity(club);
  return now.club_name === record.club_name && now.cnpj === record.cnpj;
}
