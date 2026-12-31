import { describe, it, expect } from 'vitest';
import { computeBadge } from './MyInterests';

describe('Meus interesses: situação do pedido + situação do pet', () => {
  const adoptedByMe = { interestStatus: 'chat_opened', petStatus: 'adopted', adoptedBy: 'user_1', currentUid: 'user_1' };
  const adoptedByOther = { interestStatus: 'pending', petStatus: 'adopted', adoptedBy: 'user_99', currentUid: 'user_1' };
  const rejected = { interestStatus: 'rejected', petStatus: 'in_process', adoptedBy: null, currentUid: 'user_1' };
  const chatting = { interestStatus: 'chat_opened', petStatus: 'in_process', adoptedBy: null, currentUid: 'user_1' };
  const chattingAvailable = { interestStatus: 'chat_opened', petStatus: 'available', adoptedBy: null, currentUid: 'user_1' };
  const inProcess = { interestStatus: 'pending', petStatus: 'in_process', adoptedBy: null, currentUid: 'user_1' };
  const pending = { interestStatus: 'pending', petStatus: 'available', adoptedBy: null, currentUid: 'user_1' };

  it('pet adotado por VOCÊ mostra tom positivo e label feliz', () => {
    const b = computeBadge(adoptedByMe);
    expect(b.tone).toBe('positive');
    expect(b.label).toContain('Adotado por você');
  });

  it('pet adotado por OUTRO mostra tom "archived" (será grayscale + cinza)', () => {
    const b = computeBadge(adoptedByOther);
    expect(b.tone).toBe('archived');
    expect(b.icon).toBe('x');
  });

  it('interesse rejeitado vira tom "archived" mesmo que o pet ainda esteja em processo', () => {
    const b = computeBadge(rejected);
    expect(b.tone).toBe('archived');
    expect(b.icon).toBe('x');
  });

  it('interesse com chat aberto e pet em processo mostra sub específica de "conversando"', () => {
    const b = computeBadge(chatting);
    expect(b.tone).toBe('warning');
    expect(b.label).toBe('Conversa aberta');
    expect(b.sub).toContain('conversando');
  });

  it('interesse com chat aberto mas pet ainda disponível mostra subtítulo neutro', () => {
    const b = computeBadge(chattingAvailable);
    expect(b.tone).toBe('warning');
    expect(b.sub).toBe('A conversa está em aberto.');
  });

  it('pet em processo com interesse ainda pendente vira "Em adoção"', () => {
    const b = computeBadge(inProcess);
    expect(b.tone).toBe('warning');
    expect(b.label).toBe('Em adoção');
  });

  it('interesse pendente e pet disponível vira "Aguardando responsável"', () => {
    const b = computeBadge(pending);
    expect(b.tone).toBe('muted');
    expect(b.label).toBe('Aguardando responsável');
  });
});
