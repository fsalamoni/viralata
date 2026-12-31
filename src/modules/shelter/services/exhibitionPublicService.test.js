import { describe, it, expect, vi, beforeEach } from 'vitest';

const getDocs = vi.fn();
const getDoc = vi.fn();
const where = vi.fn();
vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(), doc: vi.fn(), limit: vi.fn(), orderBy: vi.fn(), query: vi.fn(),
  where: (...args) => where(...args), getDocs: (...args) => getDocs(...args), getDoc: (...args) => getDoc(...args),
}));
const { getPublicExhibition, listUpcomingPublicExhibitions } = await import('./exhibitionPublicService');

const row = (id, data) => ({ id, exists: () => true, data: () => data });

describe('exhibitionPublicService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lista as que não acabaram, da mais próxima para a mais distante, sem as encerradas antes da hora', async () => {
    getDocs.mockResolvedValue({ docs: [
      row('b', { datetime_start: '2027-02-10T12:00:00.000Z', status: 'scheduled' }),
      row('x', { datetime_start: '2027-01-02T12:00:00.000Z', status: 'completed' }),
      row('a', { datetime_start: '2027-01-10T12:00:00.000Z', status: 'active' }),
    ] });
    expect((await listUpcomingPublicExhibitions()).map((e) => e.id)).toEqual(['a', 'b']);
    expect(where).toHaveBeenCalledWith('datetime_end', '>=', expect.stringMatching(/Z$/));
  });

  it('falha de leitura chega a quem chamou, em vez de virar agenda vazia', async () => {
    getDocs.mockRejectedValue(new Error('offline'));
    await expect(listUpcomingPublicExhibitions()).rejects.toThrow('offline');
  });

  it('busca uma feira pelo código; a que não existe volta vazia', async () => {
    getDoc.mockResolvedValueOnce(row('a', { title: 'Feira' })).mockResolvedValueOnce({ exists: () => false });
    expect(await getPublicExhibition('a')).toEqual({ id: 'a', title: 'Feira' });
    expect(await getPublicExhibition('z')).toBeNull();
  });
});
