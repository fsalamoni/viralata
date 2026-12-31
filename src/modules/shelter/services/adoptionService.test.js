/**
 * @fileoverview Testes do serviço de Workflow de Adoção (Fase 3).
 *
 * Cobre:
 * - Validação de transições de status
 * - Multi-tenant (shelter_club_id obrigatório, cross-tenant bloqueado)
 * - Aprovação em lote (recusa os demais pedidos e marca o pet)
 * - Avisos para a equipe e para quem pediu
 * - Cancelamento por applicant vs abrigo
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ─── Mocks ─────────────────────────────────────────────────────────────

const mockGetDoc = vi.fn();
const mockGetDocs = vi.fn();
const mockAddDoc = vi.fn();
const mockUpdateDoc = vi.fn().mockResolvedValue(undefined);
const mockCreateAuditLog = vi.fn();
const mockCollection = vi.fn((db, ...path) => ({ _path: path.join('/') }));
const mockDoc = vi.fn((db, ...path) => ({ _path: path.join('/') }));
const mockQuery = vi.fn((...args) => ({ _q: true, _args: args }));
const mockWhere = vi.fn((...args) => ({ _w: true, _args: args }));
const mockOrderBy = vi.fn((...args) => ({ _o: true, _args: args }));
const mockLimit = vi.fn((n) => ({ _limit: n }));
const mockServerTimestamp = vi.fn(() => ({ _isServerTimestamp: true }));
const _mockBatches = [];
const mockWriteBatch = vi.fn(() => {
  const ops = [];
  const batch = {
    update: (ref, data) => ops.push({ type: 'update', ref, data }),
    set: (ref, data) => ops.push({ type: 'set', ref, data }),
    commit: vi.fn().mockResolvedValue(null),
    _ops: ops,
  };
  _mockBatches.push(batch);
  return batch;
});
const mockBatchCommit = {
  reset: () => { _mockBatches.length = 0; },
  count: () => _mockBatches.filter((b) => b.commit.mock.calls.length > 0).length,
};
const mockDb = { _isDb: true };

vi.mock('firebase/firestore', () => ({
  collection: (...args) => mockCollection(...args),
  doc: (...args) => mockDoc(...args),
  getDoc: (...args) => mockGetDoc(...args),
  getDocs: (...args) => mockGetDocs(...args),
  addDoc: (...args) => mockAddDoc(...args),
  updateDoc: (...args) => mockUpdateDoc(...args),
  query: (...args) => mockQuery(...args),
  where: (...args) => mockWhere(...args),
  orderBy: (...args) => mockOrderBy(...args),
  limit: (n) => mockLimit(n),
  serverTimestamp: () => mockServerTimestamp(),
  writeBatch: () => mockWriteBatch(),
}));

vi.mock('@/core/config/firebase', () => ({ db: mockDb }));

vi.mock('@/core/lib/logger', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

vi.mock('@/core/services/auditService', () => ({
  createAuditLog: (...args) => mockCreateAuditLog(...args),
}));

// Mock do timelineService pra não cascatear de verdade
vi.mock('@/modules/shelter/services/timelineService', () => ({
  addTimelineEvent: vi.fn().mockResolvedValue({ id: 'tl-evt' }),
}));

const mockCreateNotification = vi.fn().mockResolvedValue(undefined);
const mockNotifyUsers = vi.fn().mockResolvedValue(undefined);
vi.mock('@/core/services/notificationService', async (importOriginal) => ({
  NOTIFICATION_TYPE: (await importOriginal()).NOTIFICATION_TYPE,
  createNotification: (...args) => mockCreateNotification(...args),
  notifyUsers: (...args) => mockNotifyUsers(...args),
}));
vi.mock('@/modules/organizations/services/clubStaffService', () => ({
  listClubStaffIds: vi.fn().mockResolvedValue(['staff-1']),
}));

// BUG-31 (2026-07-20): adoptionService agora chama ensureCanMutatePet
// ao aprovar (defense-in-depth de permissões de pet). Mockamos
// para não cascatear Firestore real.
const mockCreateAdopterHistory = vi.fn().mockResolvedValue('h1');
vi.mock('@/modules/pets/services/petHistoryService', () => ({
  createAdopterHistory: (...args) => mockCreateAdopterHistory(...args),
}));
vi.mock('@/modules/pets/services/petService', () => ({
  ensureCanMutatePet: vi.fn().mockResolvedValue(undefined),
}));

const {
  submitAdoptionApplication,
  listApplications,
  getApplication,
  decideApplication,
  cancelApplication,
  completeAdoption,
  replyInterview,
  scheduleInterview,
} = await import('./adoptionService');
const {
  APPLICATION_STATUS,
  APPLICATION_STATUS_LABELS,
  isTerminal,
  nextStatuses,
  assertValidTransition,
  applicantDefaults,
  toApplicantForm,
  describeApplicantForm,
  submitApplicationSchema,
  HOUSING_OPTIONS,
} = await import('@/modules/shelter/domain/operational/adoption');

beforeEach(() => {
  mockGetDoc.mockReset();
  mockGetDocs.mockReset();
  mockAddDoc.mockReset();
  mockUpdateDoc.mockClear();
  mockCreateAuditLog.mockReset().mockResolvedValue(null);
  mockCreateNotification.mockClear();
  mockNotifyUsers.mockClear();
  mockWriteBatch.mockClear();
  mockBatchCommit.reset();
});

function appSnap(data, id = 'a1') {
  return { id, exists: () => true, data: () => data };
}

function memberSnap(role = 'admin') {
  return { exists: () => true, data: () => ({ role, club_id: 'c1' }) };
}

/**
 * Mock que reconhece paths:
 *  - adoption_workflow/{id} → appSnap(data)
 *  - club_members/{id} → memberSnap(role)
 *  - outros → missingSnap()
 */
function setupGetDocMock({ appData, memberRole = 'admin' } = {}) {
  mockGetDoc.mockImplementation((ref) => {
    const path = ref?._path || '';
    if (path.includes('adoption_workflow/')) {
      return Promise.resolve(appSnap(appData || { status: 'applied', shelter_club_id: 'c1' }));
    }
    if (path.includes('club_members/')) {
      return Promise.resolve(memberSnap(memberRole));
    }
    return Promise.resolve(missingSnap());
  });
}
function missingSnap() {
  return { exists: () => false };
}

// ─── Estados / transitions ─────────────────────────────────────────────

describe('APPLICATION_STATUS', () => {
  it('tem 7 estados', () => {
    expect(APPLICATION_STATUS.length).toBe(7);
  });
});

describe('assertValidTransition', () => {
  it('permite applied → under_review', () => {
    expect(() => assertValidTransition('applied', 'under_review')).not.toThrow();
  });
  it('permite applied → cancelled', () => {
    expect(() => assertValidTransition('applied', 'cancelled')).not.toThrow();
  });
  it('permite under_review → approved', () => {
    expect(() => assertValidTransition('under_review', 'approved')).not.toThrow();
  });
  it('permite decidir direto, sem passar por "em análise"', () => {
    expect(() => assertValidTransition('applied', 'approved')).not.toThrow();
    expect(() => assertValidTransition('applied', 'rejected')).not.toThrow();
  });
  it('rejeita applied → adoption_completed (sem aprovação)', () => {
    expect(() => assertValidTransition('applied', 'adoption_completed')).toThrow(/situação mudou/);
  });
  it('rejeita rejected → qualquer (terminal)', () => {
    expect(() => assertValidTransition('rejected', 'approved')).toThrow();
  });
  it('rejeita status inválido', () => {
    expect(() => assertValidTransition('foo', 'applied')).toThrow(/inválido/);
  });
});

describe('isTerminal', () => {
  it('true para rejected, adoption_completed, cancelled, withdrawn', () => {
    expect(isTerminal('rejected')).toBe(true);
    expect(isTerminal('adoption_completed')).toBe(true);
    expect(isTerminal('cancelled')).toBe(true);
    expect(isTerminal('withdrawn')).toBe(true);
  });
  it('false para applied, under_review, approved', () => {
    expect(isTerminal('applied')).toBe(false);
    expect(isTerminal('under_review')).toBe(false);
    expect(isTerminal('approved')).toBe(false);
  });
});

describe('nextStatuses', () => {
  it('applied pode ser analisado, decidido, cancelado ou retirado', () => {
    expect([...nextStatuses('applied')].sort()).toEqual(
      ['approved', 'cancelled', 'rejected', 'under_review', 'withdrawn'],
    );
  });
  it('rejected não tem próximos', () => {
    expect(nextStatuses('rejected')).toEqual([]);
  });
});

// ─── submitAdoptionApplication ─────────────────────────────────────────

describe('submitAdoptionApplication', () => {
  it('lança se actor.uid falta', async () => {
    await expect(
      submitAdoptionApplication({ pet_id: 'p1', shelter_club_id: 'c1', applicant_form: {
        full_name: 'Maria', reason_to_adopt: 'Porque amo animais',
      } }, {}),
    ).rejects.toThrow(/Entre na sua conta/);
  });

  it('rejeita form sem reason_to_adopt', async () => {
    await expect(
      submitAdoptionApplication({ pet_id: 'p1', shelter_club_id: 'c1', applicant_form: {
        full_name: 'Maria',
      } }, { uid: 'u1' }),
    ).rejects.toThrow();
  });

  it('cria application com audit', async () => {
    mockAddDoc.mockResolvedValue({ id: 'app-new' });
    const r = await submitAdoptionApplication({
      pet_id: 'p1',
      shelter_club_id: 'c1',
      applicant_form: {
        full_name: 'Maria Silva',
        reason_to_adopt: 'Sempre quis um cachorro',
        has_yard: true,
        household_size: 3,
      },
    }, { uid: 'u1', displayName: 'Maria' });
    expect(r.id).toBe('app-new');
    expect(mockAddDoc).toHaveBeenCalled();
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'adoption_application_submitted' }),
    );
  });

  it('avisa a equipe com o link da aba de pedidos', async () => {
    mockAddDoc.mockResolvedValue({ id: 'app-new' });
    await submitAdoptionApplication({
      pet_id: 'p1',
      pet_name: 'Rex',
      shelter_club_id: 'c1',
      applicant_form: { full_name: 'Maria Silva', reason_to_adopt: 'Sempre quis um cachorro' },
    }, { uid: 'u1', displayName: 'Maria' });
    expect(mockNotifyUsers).toHaveBeenCalledWith(['staff-1'], expect.objectContaining({
      message: 'Maria Silva quer adotar Rex.',
      link: '/organizacoes/c1/admin?tab=applications',
    }));
  });
});

// ─── listApplications ──────────────────────────────────────────────────

describe('listApplications', () => {
  it('retorna [] se db indisponível', async () => {
    const orig = (await import('@/core/config/firebase')).db;
    (await import('@/core/config/firebase')).db = null;
    expect(await listApplications('c1')).toEqual([]);
    (await import('@/core/config/firebase')).db = orig;
  });

  it('lança sem shelterClubId', async () => {
    await expect(listApplications('')).rejects.toThrow(/shelterClubId/);
  });

  it('mapeia docs com id', async () => {
    mockGetDocs.mockResolvedValue({
      docs: [
        { id: 'a1', data: () => ({ status: 'applied' }) },
        { id: 'a2', data: () => ({ status: 'under_review' }) },
      ],
    });
    const r = await listApplications('c1');
    expect(r).toHaveLength(2);
    expect(r[0].id).toBe('a1');
  });
});

// ─── getApplication ────────────────────────────────────────────────────

describe('getApplication', () => {
  it('retorna null se não existe', async () => {
    mockGetDoc.mockResolvedValue(missingSnap());
    expect(await getApplication('c1', 'a1')).toBeNull();
  });
  it('retorna doc se existe', async () => {
    setupGetDocMock({ appData: { status: 'applied' } });
    const r = await getApplication('c1', 'a1');
    expect(r.id).toBe('a1');
    expect(r.status).toBe('applied');
  });
});

// ─── decideApplication ─────────────────────────────────────────────────

describe('decideApplication', () => {
  it('lança se app não existe', async () => {
    mockGetDoc.mockResolvedValue(missingSnap());
    await expect(
      decideApplication('c1', 'a1', { to_status: 'under_review' }, { uid: 'u1' }),
    ).rejects.toThrow(/Pedido não encontrado/);
  });

  it('rejeita sem actor.uid', async () => {
    setupGetDocMock({ appData: { status: 'applied', shelter_club_id: 'c1' } });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'under_review' }, {}),
    ).rejects.toThrow(/Entre na sua conta/);
  });

  it('rejeita cross-tenant', async () => {
    setupGetDocMock({ appData: { status: 'applied', shelter_club_id: 'c2' } });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'under_review' }, { uid: 'u1' }),
    ).rejects.toThrow();
  });

  it('não conclui sem passar pela entrega com assinatura', async () => {
    setupGetDocMock({ appData: { status: 'approved', shelter_club_id: 'c1' } });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'adoption_completed' }, { uid: 'u1' }),
    ).rejects.toThrow(/assinatura do abrigo/);
  });

  it('rejeita quem é da equipe mas não cuida dos animais', async () => {
    setupGetDocMock({ appData: { status: 'applied', shelter_club_id: 'c1' }, memberRole: 'member' });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'approved' }, { uid: 'u1' }),
    ).rejects.toThrow(/permissão/);
  });

  it('rejeita status terminal', async () => {
    setupGetDocMock({ appData: { status: 'rejected', shelter_club_id: 'c1' } });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'under_review' }, { uid: 'u1' }),
    ).rejects.toThrow(/já foi encerrado/);
  });

  it('rejeita recusa sem motivo', async () => {
    setupGetDocMock({ appData: { status: 'under_review', shelter_club_id: 'c1' } });
    await expect(
      decideApplication('c1', 'a1', { to_status: 'rejected' }, { uid: 'u1' }),
    ).rejects.toThrow(/decision_notes/);
  });

  it('move applied → under_review com sucesso', async () => {
    setupGetDocMock({ appData: { status: 'applied', shelter_club_id: 'c1' } });
    const r = await decideApplication('c1', 'a1', {
      to_status: 'under_review',
      decision_notes: 'Em análise',
    }, { uid: 'u1' });
    expect(r.status).toBe('under_review');
  });

  it('aprovação grava tudo em um lote: pedido, recusa dos demais e pet', async () => {
    mockGetDoc.mockImplementation((ref) => {
      if (ref._path.includes('adoption_workflow/')) {
        return Promise.resolve(appSnap({
          status: 'applied', shelter_club_id: 'c1', pet_id: 'pet-1', pet_name: 'Rex', applicant_uid: 'u-maria',
        }));
      }
      if (ref._path.includes('club_members/')) return Promise.resolve(memberSnap('admin'));
      return Promise.resolve(appSnap({ owner_type: 'organization', owner_id: 'c1' }, 'pet-1'));
    });
    mockGetDocs.mockResolvedValueOnce({
      docs: [{
        id: 'a-other',
        ref: { _path: 'a-other' },
        data: () => ({ shelter_club_id: 'c1', pet_name: 'Rex', applicant_uid: 'u-joao' }),
      }],
    });

    const r = await decideApplication('c1', 'a1', {
      to_status: 'approved',
      decision_notes: 'Combine a entrega no sábado',
    }, { uid: 'u1' });

    expect(r.status).toBe('approved');
    expect(mockBatchCommit.count()).toBe(1);
    const ops = _mockBatches[0]._ops;
    expect(ops.map((o) => o.data.status)).toEqual(['approved', 'rejected', 'adopted']);
    // A mensagem da aprovação é particular: não pode ir para os recusados.
    expect(ops[1].data.decision_notes).not.toContain('sábado');
    expect(ops[2].data.adopted_by).toBe('u-maria');
    const notices = mockCreateNotification.mock.calls.map(([n]) => [n.userId, n.message.includes('sábado')]);
    expect(notices).toEqual([['u-maria', true], ['u-joao', false]]);
  });
});

// ─── conversa e entrega ────────────────────────────────────────────────

describe('conversa e entrega', () => {
  const app = { shelter_club_id: 'c1', pet_id: 'pet-1', pet_name: 'Rex', applicant_uid: 'u-maria', applicant_form: { full_name: 'Maria' } };

  it('marcar a conversa abre a análise e avisa a pessoa', async () => {
    setupGetDocMock({ appData: { ...app, status: 'applied' } });
    await scheduleInterview('c1', 'a1', { at: '2030-01-10T15:00:00.000Z', mode: 'phone' }, { uid: 'u1' });
    expect(mockUpdateDoc.mock.calls[0][1]).toMatchObject({ interview_status: 'scheduled', status: 'under_review' });
    expect(mockCreateNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-maria', link: '/adocoes/c1/a1' }));
  });

  it('só quem pediu responde, e pedir outro horário exige dizer quando', async () => {
    setupGetDocMock({ appData: { ...app, status: 'under_review' } });
    await expect(replyInterview('c1', 'a1', { confirmed: true }, { uid: 'outra' })).rejects.toThrow(/quem fez o pedido/);
    await expect(replyInterview('c1', 'a1', { confirmed: false }, { uid: 'u-maria' })).rejects.toThrow(/quando você pode/);
    await replyInterview('c1', 'a1', { confirmed: true }, { uid: 'u-maria' });
    expect(mockUpdateDoc.mock.calls[0][1]).toMatchObject({ interview_status: 'confirmed' });
  });

  it('a entrega assina o termo e cria o acompanhamento no mesmo lote', async () => {
    setupGetDocMock({ appData: { ...app, status: 'approved' } });
    await completeAdoption('c1', 'a1', { delivered_on: '2026-03-01', signature_text: 'Dona Lia' }, { uid: 'u1' });
    const ops = _mockBatches[0]._ops;
    expect(ops.map((o) => [o.type, o.ref._path])).toEqual([
      ['update', 'clubs/c1/adoption_workflow/a1'], ['set', 'clubs/c1/post_adoption/a1'],
    ]);
    expect(ops[0].data).toMatchObject({ status: 'adoption_completed', shelter_signature_text: 'Dona Lia' });
    expect(ops[1].data).toMatchObject({ adopter_uid: 'u-maria', status: 'active' });
    expect(ops[1].data.milestones).toHaveLength(5);
    expect(mockCreateAdopterHistory).toHaveBeenCalledWith(
      'pet-1', expect.objectContaining({ adopter_uid: 'u-maria', adopter_name: 'Maria', start_date: '2026-03-01', status: 'active' }), { uid: 'u1' },
    );
  });

  it('não conclui pedido que não foi aprovado', async () => {
    setupGetDocMock({ appData: { ...app, status: 'under_review' } });
    await expect(
      completeAdoption('c1', 'a1', { delivered_on: '2026-03-01', signature_text: 'Dona Lia' }, { uid: 'u1' }),
    ).rejects.toThrow();
    expect(mockBatchCommit.count()).toBe(0);
  });
});

// ─── cancelApplication ─────────────────────────────────────────────────

describe('cancelApplication', () => {
  it('lança se app não existe', async () => {
    mockGetDoc.mockResolvedValue(missingSnap());
    await expect(
      cancelApplication('c1', 'a1', 'mudei de ideia', { uid: 'u1' }),
    ).rejects.toThrow(/Pedido não encontrado/);
  });

  it('rejeita cancelamento por quem não pediu nem é da equipe', async () => {
    setupGetDocMock({
      appData: { status: 'applied', shelter_club_id: 'c1', applicant_uid: 'u-other' },
      memberRole: 'member',
    });
    await expect(
      cancelApplication('c1', 'a1', 'foo', { uid: 'u-attacker' }),
    ).rejects.toThrow(/equipe do abrigo/);
    expect(mockBatchCommit.count()).toBe(0);
  });

  it('desfazer aprovação devolve o pet para adoção', async () => {
    setupGetDocMock({ appData: {
      status: 'approved', shelter_club_id: 'c1', applicant_uid: 'u-other', pet_id: 'pet-1',
    } });
    await cancelApplication('c1', 'a1', 'não apareceu', { uid: 'u-shelter-admin' });
    expect(_mockBatches[0]._ops[1].data).toMatchObject({ status: 'available', adopted_by: null });
  });

  it('applicant pode withdraw (vira withdrawn, não cancelled)', async () => {
    setupGetDocMock({ appData: {
      status: 'applied', shelter_club_id: 'c1', applicant_uid: 'u1',
    } });
    const r = await cancelApplication('c1', 'a1', 'mudei de ideia', { uid: 'u1' });
    expect(r.status).toBe('withdrawn');
  });

  it('abrigo pode cancelar (vira cancelled, não withdrawn)', async () => {
    setupGetDocMock({ appData: {
      status: 'applied', shelter_club_id: 'c1', applicant_uid: 'u-other',
    } });
    const r = await cancelApplication('c1', 'a1', 'pet não está mais disponível', {
      uid: 'u-shelter-admin',
    });
    expect(r.status).toBe('cancelled');
  });

  it('rejeita cancel de app em status terminal', async () => {
    setupGetDocMock({ appData: {
      status: 'rejected', shelter_club_id: 'c1', applicant_uid: 'u1',
    } });
    await expect(
      cancelApplication('c1', 'a1', 'foo', { uid: 'u1' }),
    ).rejects.toThrow(/já foi encerrado/);
  });
});

// ─── Formulário ────────────────────────────────────────────────────────

describe('formulário do pedido', () => {
  const wizardForm = {
    ...applicantDefaults({ email: 'maria@demo.test', displayName: 'Maria Silva' }, { phone: '51999990000' }),
    housing: 'house_with_yard',
    reason_to_adopt: 'Temos espaço e tempo para cuidar.',
  };

  it('aproveita os dados do cadastro', () => {
    expect(wizardForm).toMatchObject({ full_name: 'Maria Silva', email: 'maria@demo.test', phone: '51999990000' });
  });

  it.each(HOUSING_OPTIONS.map((o) => o.value))('moradia "%s" passa na validação do serviço', (housing) => {
    const parsed = submitApplicationSchema.safeParse({
      pet_id: 'p1', shelter_club_id: 'c1', applicant_form: toApplicantForm({ ...wizardForm, housing }),
    });
    expect(parsed.error?.issues).toBeUndefined();
  });

  it('descreve as respostas em português para o abrigo', () => {
    const text = JSON.stringify(describeApplicantForm(toApplicantForm(wizardForm)));
    expect(text).toContain('Casa');
    expect(text).not.toContain('house');
  });
});

// ─── Labels ────────────────────────────────────────────────────────────

describe('APPLICATION_STATUS_LABELS', () => {
  it('tem label pt-BR para cada status', () => {
    for (const s of APPLICATION_STATUS) {
      expect(APPLICATION_STATUS_LABELS[s]).toBeTruthy();
    }
  });
});
