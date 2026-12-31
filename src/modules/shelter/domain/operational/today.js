/**
 * O que espera por alguém da equipe hoje: a lista que abre o painel do abrigo.
 *
 * Função pura. Cada lista é opcional: quem chama só passa o que a pessoa pode
 * ver. `tab` é o valor de `?tab=` da aba onde a pendência se resolve.
 */
import { parseTimestamp } from '@/core/utils/timestamp';
import { todayISO } from '@/core/utils/time';
import { plural } from '@/core/utils/plural';
import { isTerminal } from './adoption';
import { isFosterNearEnd, isFosterOverdue } from './foster';
import { followUpSteps } from './postAdoption';
import { isTaskOverdue, taskHasOverdueThirdParty, TASK_PHASE } from './tasks';
import { routineState, runId } from './routines';
import { stockPosition } from './stock';
import { assetState } from './assets';
import { isOngoing } from './petOpsScheduling';
import { certificateName, certificatesSummary } from '../documents/certificates';
import { godparentState } from '../finance/godparents';
import { sponsorsSummary } from '../finance/sponsors';
import { ORDER_STATUS } from '../store/products';

const DAY_MS = 86_400_000;
const toMillis = (value) => parseTimestamp(value)?.getTime() ?? null;
const LATE_ANSWER_DAYS = 2;

const firstNames = (list, name) => {
  const all = [...new Set(list.map(name).filter(Boolean))];
  return all.length > 3 ? `${all.slice(0, 2).join(', ')} e mais ${all.length - 2}` : all.join(', ');
};

export function todayItems(data = {}, now = new Date()) {
  const items = [];
  const add = (key, list, one, many, tab, { urgent = false, hint = '' } = {}) => {
    if (list.length) items.push({ key, count: list.length, text: plural(list.length, one, many), tab, urgent, hint });
  };
  const today = todayISO(now);
  const list = (key) => data[key] || [];
  const isToday = (value) => { const ms = toMillis(value); return ms != null && todayISO(new Date(ms)) === today; };
  const applicant = (a) => a.applicant_form?.full_name;
  const petName = (x) => x.pet_name;

  // ── Adoção ──
  const adoption = 'applications';
  const open = list('applications').filter((a) => !isTerminal(a.status));
  const applied = open.filter((a) => a.status === 'applied');
  const oldest = Math.min(...applied.map((a) => toMillis(a.created_at) ?? now.getTime()));
  const waitingDays = Math.floor((now - oldest) / DAY_MS);
  add('applied', applied, 'pedido de adoção sem resposta', 'pedidos de adoção sem resposta', adoption, {
    urgent: waitingDays >= LATE_ANSWER_DAYS,
    hint: waitingDays >= 1 ? `O mais antigo espera há ${plural(waitingDays, 'dia')}` : firstNames(applied, applicant),
  });
  add('returns', list('postAdoptions').filter((p) => p.status === 'active' && p.return_requested_at),
    'pedido de devolução', 'pedidos de devolução', adoption, { urgent: true, hint: 'Fale com a família e combine a volta do pet' });
  const review = open.filter((a) => a.status === 'under_review');
  add('reschedule', review.filter((a) => a.interview_status === 'reschedule'),
    'pessoa pediu outro horário de conversa', 'pessoas pediram outro horário de conversa', adoption);
  const talks = review.filter((a) => ['scheduled', 'confirmed'].includes(a.interview_status) && isToday(a.interview_at));
  add('interviews', talks, 'conversa de adoção hoje', 'conversas de adoção hoje', adoption, { hint: firstNames(talks, applicant) });
  const decide = review.filter((a) => a.interview_status !== 'reschedule' && !talks.includes(a)
    && !(toMillis(a.interview_at) > now.getTime()));
  add('decide', decide, 'pedido em análise espera decisão', 'pedidos em análise esperam decisão', adoption, { hint: firstNames(decide, petName) });
  const deliver = open.filter((a) => a.status === 'approved');
  add('deliver', deliver, 'adoção aprovada espera a entrega', 'adoções aprovadas esperam a entrega', adoption, { hint: firstNames(deliver, petName) });
  const silent = list('postAdoptions').filter((p) => p.status === 'active' && followUpSteps(p, now).some((s) => s.late));
  add('silent', silent, 'família sem dar notícias do pet', 'famílias sem dar notícias do pet', adoption, { hint: firstNames(silent, petName) });

  // ── Cuidados, tarefas e rotina ──
  const names = Object.fromEntries(list('pets').map((p) => [p.id, p.name]));
  const treated = [...new Set(list('medications').filter((m) => isOngoing(m, now)).map((m) => m.pet_id))];
  add('medications', treated, 'pet toma remédio hoje', 'pets tomam remédio hoje', 'ops_medications', { hint: firstNames(treated, (id) => names[id]) });
  const tasks = list('tasks').filter((t) => ![TASK_PHASE.DONE, TASK_PHASE.ARCHIVED].includes(t.phase));
  const dueToday = tasks.filter((t) => isToday(t.due_at));
  add('tasks_late', tasks.filter((t) => isTaskOverdue(t, now.getTime()) && !dueToday.includes(t)),
    'tarefa atrasada', 'tarefas atrasadas', 'tasks', { urgent: true });
  add('tasks_today', dueToday, 'tarefa para hoje', 'tarefas para hoje', 'tasks', { hint: firstNames(dueToday, (t) => t.title) });
  add('tasks_waiting', tasks.filter((t) => t.phase === TASK_PHASE.AWAITING_THIRD_PARTY && taskHasOverdueThirdParty(t, now.getTime())),
    'tarefa espera alguém de fora além do prazo', 'tarefas esperam alguém de fora além do prazo', 'tasks');
  const runs = Object.fromEntries(list('routineRuns').map((r) => [r.id, r]));
  const routines = list('routines').filter((r) => !routineState(r, runs[runId(r.id, today)]).complete);
  add('routines', routines, 'rotina de hoje por concluir', 'rotinas de hoje por concluir', 'operations', { hint: firstNames(routines, (r) => r.title) });
  const stock = list('stock').map((item) => ({ item, position: stockPosition(item, today) })).filter((s) => s.position.alert);
  add('stock', stock, 'item do estoque pede atenção', 'itens do estoque pedem atenção', 'operations', {
    urgent: stock.some((s) => s.position.situation === 'out' || s.position.expired > 0),
    hint: firstNames(stock, (s) => s.item.name),
  });
  const loans = list('assets').filter((a) => assetState(a, today).overdue.length);
  add('loans', loans, 'empréstimo passou da data de devolução', 'empréstimos passaram da data de devolução', 'operations', { hint: firstNames(loans, (a) => a.name) });

  // ── Pessoas ──
  add('join', list('joinRequests'), 'pessoa quer entrar na equipe', 'pessoas querem entrar na equipe', 'team',
    { hint: firstNames(list('joinRequests'), (r) => r.user_name) });
  const housed = list('fosters').filter((f) => ['active', 'extended'].includes(f.status));
  const overdue = housed.filter((f) => isFosterOverdue(f.end_date, now));
  const ending = housed.filter((f) => isFosterNearEnd(f.end_date, now));
  add('foster_late', overdue, 'lar temporário com prazo vencido', 'lares temporários com prazo vencido', 'foster', { urgent: true, hint: firstNames(overdue, petName) });
  add('foster_ending', ending, 'lar temporário termina nesta semana', 'lares temporários terminam nesta semana', 'foster', { hint: firstNames(ending, petName) });
  const chats = list('chats').filter((t) => t.status === 'open' && t.last_message && t.last_message_sender_id === t.user_id);
  add('chats', chats, 'conversa sem resposta', 'conversas sem resposta', 'chat', { hint: firstNames(chats, (t) => t.user_name) });
  add('ombud', list('ombud').filter((r) => r.status !== 'closed'),
    'mensagem da ouvidoria sem resposta', 'mensagens da ouvidoria sem resposta', 'ombud');

  // ── Dinheiro ──
  add('receipts', list('receipts').filter((r) => r.status === 'pending'),
    'comprovante de doação para conferir', 'comprovantes de doação para conferir', 'donations');
  add('godparents', list('godparents').filter((p) => godparentState(p, today).declared.length),
    'contribuição de padrinho para confirmar', 'contribuições de padrinhos para confirmar', 'godparents');
  add('orders', list('orders').filter((o) => [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED, ORDER_STATUS.PAID].includes(o.status)),
    'pedido da loja para atender', 'pedidos da loja para atender', 'store');

  // ── Prazos ──
  const certificates = certificatesSummary(list('certificates'), today);
  add('certificates', certificates.expired, 'certidão vencida', 'certidões vencidas', 'certificates', { urgent: true, hint: firstNames(certificates.expired, certificateName) });
  add('certificates_ending', certificates.expiring, 'certidão vence em até 30 dias', 'certidões vencem em até 30 dias', 'certificates', { hint: firstNames(certificates.expiring, certificateName) });
  const sponsors = sponsorsSummary(list('sponsors'), today);
  add('sponsors', sponsors.expired, 'parceria com prazo terminado', 'parcerias com prazo terminado', 'sponsors', { hint: firstNames(sponsors.expired, (s) => s.name) });
  add('sponsors_ending', sponsors.expiring, 'parceria para renovar em até 30 dias', 'parcerias para renovar em até 30 dias', 'sponsors', { hint: firstNames(sponsors.expiring, (s) => s.name) });

  // `sort` é estável: dentro de cada grupo vale a ordem acima.
  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}
