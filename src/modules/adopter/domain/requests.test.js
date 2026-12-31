import { describe, it, expect } from 'vitest';
import { mergeRequests, requestState } from './requests';

const at = (day) => `2026-12-${day}T12:00:00Z`;

describe('Minhas adoções: lista única de pedidos', () => {
  it('junta abrigo e tutor do mais recente ao mais antigo, sem repetir o pet', () => {
    const list = mergeRequests(
      [{ id: 'a1', pet_id: 'mel', created_at: at(10) }],
      [
        { id: 'i1', pet_id: 'mel', created_at: at(9) },
        { id: 'i2', pet_id: 'bob', created_at: at(12) },
      ],
    );
    expect(list.map((r) => [r.id, r.kind])).toEqual([['i2', 'tutor'], ['a1', 'shelter']]);
  });
});

describe('Minhas adoções: situação de cada pedido', () => {
  const tutor = (fields) => ({ kind: 'tutor', user_id: 'eu', status: 'pending', ...fields });

  it('pedido ao abrigo mostra a mensagem do abrigo e fecha quando recusado', () => {
    expect(requestState({ kind: 'shelter', status: 'approved' })).toMatchObject({ label: 'Aprovado', closed: false });
    expect(requestState({ kind: 'shelter', status: 'rejected', decision_notes: 'Casa sem tela.' }))
      .toMatchObject({ closed: true, detail: 'Mensagem do abrigo: Casa sem tela.' });
  });

  it('pet adotado: por mim continua em aberto, por outra pessoa encerra', () => {
    expect(requestState(tutor(), { status: 'adopted', adopted_by: 'eu' })).toMatchObject({ label: 'Adotado por você', closed: false });
    expect(requestState(tutor(), { status: 'adopted', adopted_by: 'outra' })).toMatchObject({ label: 'Já foi adotado', closed: true });
  });

  it('pet que saiu do ar encerra; pet ainda carregando não', () => {
    expect(requestState(tutor(), null).closed).toBe(true);
    expect(requestState(tutor(), undefined).closed).toBe(false);
  });

  it('curtida sem pedido convida a pedir; com pedido, espera a resposta', () => {
    expect(requestState(tutor(), { status: 'available' }).action).toBe('adopt');
    expect(requestState(tutor({ applicant_form: {} }), { status: 'available' })).toMatchObject({ label: 'Enviado' });
    expect(requestState(tutor({ status: 'chat_opened' }), { status: 'in_process' }).action).toBe('chat');
    expect(requestState(tutor({ status: 'rejected' }), { status: 'in_process' }).closed).toBe(true);
  });
});
