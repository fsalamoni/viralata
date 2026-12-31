/**
 * "Minhas adoções": junta os pedidos feitos a abrigos (`adoption_workflow`) e
 * os feitos a tutores (`adoption_interests`) numa lista só.
 */
import { parseTimestamp } from '@/core/utils/timestamp';

const SHELTER_STATE = {
  applied: ['Enviado', 'O abrigo recebeu e vai analisar.', 'default'],
  under_review: ['Em análise', 'O abrigo está analisando o seu pedido.', 'warning'],
  approved: ['Aprovado', 'Combine a entrega com o abrigo.', 'success'],
  adoption_completed: ['Adotado por você', 'O termo e o acompanhamento ficam no pedido.', 'success'],
  rejected: ['Não aprovado', 'Desta vez o abrigo não aprovou.', 'secondary'],
  cancelled: ['Cancelado', 'Este pedido foi cancelado.', 'secondary'],
  withdrawn: ['Você desistiu', '', 'secondary'],
};
const CLOSED = ['rejected', 'cancelled', 'withdrawn'];

/** Lista única, do mais recente ao mais antigo. Curtida antiga em pet de abrigo some quando já existe o pedido. */
export function mergeRequests(applications = [], interests = []) {
  const asked = new Set(applications.map((a) => a.pet_id));
  return [
    ...applications.map((a) => ({ ...a, kind: 'shelter' })),
    ...interests.filter((i) => !asked.has(i.pet_id)).map((i) => ({ ...i, kind: 'tutor' })),
  ].sort((a, b) => (parseTimestamp(b.created_at)?.getTime() || 0) - (parseTimestamp(a.created_at)?.getTime() || 0));
}

const state = ([label, detail, tone], extra) => ({ label, detail, tone, closed: false, ...extra });

/**
 * Em que pé está o pedido, nas palavras de quem adota.
 * @param {object} request item de `mergeRequests`
 * @param {object|null|undefined} pet undefined enquanto carrega, null quando saiu do ar
 * @returns {{ label: string, detail: string, tone: string, closed: boolean, action?: 'chat'|'adopt' }}
 */
export function requestState(request, pet) {
  const { kind, status } = request;
  if (kind === 'shelter') {
    return state(SHELTER_STATE[status] || SHELTER_STATE.applied, {
      closed: CLOSED.includes(status),
      ...(request.decision_notes && { detail: `Mensagem do abrigo: ${request.decision_notes}` }),
    });
  }
  if (pet === null) return state(['Fora do ar', 'O responsável tirou este pet do Viralata.', 'secondary'], { closed: true });
  if (pet?.status === 'adopted') {
    return pet.adopted_by === request.user_id
      ? state(['Adotado por você', 'Obrigado por adotar.', 'success'])
      : state(['Já foi adotado', 'Este pet encontrou uma família.', 'secondary'], { closed: true });
  }
  if (status === 'rejected') return state(['Não escolhido', 'O responsável escolheu outra pessoa.', 'secondary'], { closed: true });
  if (status === 'chat_opened') return state(['Em conversa', 'O responsável quer falar com você.', 'success'], { action: 'chat' });
  if (pet?.status === 'unavailable') return state(['Pausado', 'O responsável pausou este anúncio.', 'secondary']);
  if (request.applicant_form) return state(['Enviado', 'Esperando a resposta do responsável.', 'default']);
  return state(['Você curtiu', 'Para adotar, envie o seu pedido.', 'secondary'], { action: 'adopt' });
}
