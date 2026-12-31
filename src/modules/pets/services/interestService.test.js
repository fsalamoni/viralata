import { beforeEach, describe, expect, it, vi } from 'vitest';

const existing = vi.hoisted(() => ({ value: null }));
vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db, col, id) => `${col}/${id}`, collection: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), getDocs: vi.fn(), deleteDoc: vi.fn(),
  getDoc: vi.fn(async () => ({ exists: () => Boolean(existing.value), data: () => existing.value })),
  setDoc: vi.fn(), updateDoc: vi.fn(), serverTimestamp: () => 'agora',
}));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn() }));
vi.mock('@/core/services/notificationService', () => ({ createNotification: vi.fn(), NOTIFICATION_TYPE: {} }));
vi.mock('./petService', () => ({ getPetById: vi.fn(async () => ({ id: 'p1', name: 'Bidu', owner_id: 'dona' })), updatePet: vi.fn() }));

import { setDoc, updateDoc } from 'firebase/firestore';
import { createNotification } from '@/core/services/notificationService';
import { createInterest } from './interestService';

const ana = { uid: 'ana', displayName: 'Ana' };

describe('createInterest', () => {
  beforeEach(() => { vi.clearAllMocks(); existing.value = null; });

  it('curtir cria o interesse e avisa quem cuida', async () => {
    await createInterest('p1', 'ana', ana);
    expect(setDoc).toHaveBeenCalledWith('adoption_interests/p1_ana', expect.objectContaining({ pet_id: 'p1', status: 'pending' }));
    expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'dona', message: 'Ana gostou de Bidu.', link: '/pets/p1?tab=interests' }));
  });

  it('quem já curtiu e preenche o pedido completa o mesmo registro, sem perder as respostas', async () => {
    existing.value = { status: 'pending' };
    await createInterest('p1', 'ana', ana, { q1: 'sim' }, { phone: '51' });
    expect(setDoc).not.toHaveBeenCalled();
    expect(updateDoc).toHaveBeenCalledWith('adoption_interests/p1_ana', { applicant_form: { phone: '51' }, form_answers: { q1: 'sim' }, updated_at: 'agora' });
    expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ title: 'Novo pedido de adoção' }));
  });

  it('curtir de novo não grava nem avisa outra vez', async () => {
    existing.value = { status: 'pending' };
    await createInterest('p1', 'ana', ana);
    expect(updateDoc).not.toHaveBeenCalled();
    expect(createNotification).not.toHaveBeenCalled();
  });
});
