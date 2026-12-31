import { describe, expect, it } from 'vitest';
import { todayItems } from './today';

const NOW = new Date(2026, 11, 31, 10);
const at = (days, hour = 9) => new Date(2026, 11, 31 + days, hour).toISOString();
const keys = (data) => todayItems(data, NOW).map((i) => i.key);
const item = (key, data) => todayItems(data, NOW).find((i) => i.key === key);

describe('todayItems', () => {
  it('sem nada para resolver, lista vazia', () => {
    expect(todayItems({}, NOW)).toEqual([]);
    expect(todayItems(undefined, NOW)).toEqual([]);
  });

  it('pedido novo vira urgente depois de dois dias sem resposta', () => {
    const today = item('applied', { applications: [{ status: 'applied', created_at: at(0), applicant_form: { full_name: 'Bia' } }] });
    expect(today).toMatchObject({ count: 1, urgent: false, hint: 'Bia', tab: 'operational:applications' });
    const old = item('applied', { applications: [{ status: 'applied', created_at: at(-3) }, { status: 'applied', created_at: at(0) }] });
    expect(old).toMatchObject({ count: 2, urgent: true, hint: 'O mais antigo espera há 3 dias' });
  });

  it('cada pedido em análise aparece em uma linha só', () => {
    const review = (extra) => ({ status: 'under_review', ...extra });
    const applications = [
      review({ interview_status: 'confirmed', interview_at: at(0, 15) }), // conversa de hoje
      review({ interview_status: 'scheduled', interview_at: at(2) }), // ainda vai acontecer
      review({ interview_status: 'reschedule' }),
      review({ pet_name: 'Nina' }),
      { status: 'rejected' },
    ];
    expect(keys({ applications })).toEqual(['reschedule', 'interviews', 'decide']);
    expect(item('decide', { applications })).toMatchObject({ count: 1, hint: 'Nina' });
  });

  it('devolução passa na frente do resto', () => {
    expect(keys({
      applications: [{ status: 'approved' }],
      postAdoptions: [{ status: 'active', return_requested_at: at(-1) }, { status: 'returned', return_requested_at: at(-9) }],
    })[0]).toBe('returns');
  });

  it('tarefa de hoje não conta como atrasada, nem a concluída', () => {
    const tasks = [
      { phase: 'todo', title: 'Banho', due_at: at(0, 8) },
      { phase: 'todo', due_at: at(-2) },
      { phase: 'done', due_at: at(-2) },
    ];
    expect(item('tasks_today', { tasks })).toMatchObject({ count: 1, hint: 'Banho' });
    expect(item('tasks_late', { tasks })).toMatchObject({ count: 1, urgent: true });
  });

  it('remédio conta por pet, só enquanto está em uso', () => {
    const med = (extra) => ({ status: 'active', pet_id: 'p1', start_date: '2026-12-31', ...extra });
    const data = {
      pets: [{ id: 'p1', name: 'Rex' }],
      medications: [
        med(), med({ start_date: '2026-12-01', end_date: '2026-12-31' }),
        med({ pet_id: 'p2', start_date: '2027-01-01' }), med({ pet_id: 'p3', start_date: '2026-12-01', end_date: '2026-12-30' }),
      ],
    };
    expect(item('medications', data)).toMatchObject({ count: 1, text: '1 pet toma remédio hoje', hint: 'Rex' });
  });

  it('conversa some quando a última mensagem é do abrigo', () => {
    const chat = (sender) => ({ status: 'open', user_id: 'u1', user_name: 'Caio', last_message: 'oi', last_message_sender_id: sender });
    expect(item('chats', { chats: [chat('u1'), chat('abrigo')] })).toMatchObject({ count: 1, hint: 'Caio' });
  });

  it('ouvidoria conta enquanto não há resposta', () => {
    expect(item('ombud', { ombud: [{ status: 'new' }, { status: 'analyzing' }, { status: 'closed' }] }).count).toBe(2);
  });

  it('com muitos nomes, mostra dois e resume o resto', () => {
    const joinRequests = ['Ana', 'Bia', 'Caio', 'Davi'].map((user_name) => ({ user_name }));
    expect(item('join', { joinRequests })).toMatchObject({ count: 4, hint: 'Ana, Bia e mais 2' });
  });
});
