import { describe, it, expect } from 'vitest';
import {
  PRIVACY_LEVEL,
  MEMBER_FIELD,
  MEMBER_FIELD_DEFAULT_PRIVACY,
} from './constants.js';
import { fieldPrivacy, canViewField, filterMemberForViewer, normalizePrivacyMap } from './privacy.js';

const baseMember = {
  user_id: 'u1',
  user_name: 'Maria',
  user_email: 'maria@x.com',
  phone: '31999990000',
  whatsapp: '31999990000',
  title: 'Veterinária',
  bio: 'Cuida dos animais',
  history: 'Na ONG desde 2018',
  photo_url: 'https://example.com/maria.png',
};

const baseClub = { id: 'c1', created_by: 'owner' };

describe('privacy.constants', () => {
  it('mapeia default por campo', () => {
    expect(MEMBER_FIELD_DEFAULT_PRIVACY[MEMBER_FIELD.EMAIL]).toBe(PRIVACY_LEVEL.MEMBERS);
    expect(MEMBER_FIELD_DEFAULT_PRIVACY[MEMBER_FIELD.WHATSAPP]).toBe(PRIVACY_LEVEL.FOLLOWERS);
    expect(MEMBER_FIELD_DEFAULT_PRIVACY[MEMBER_FIELD.FULL_NAME]).toBe(PRIVACY_LEVEL.PUBLIC);
  });
});

describe('fieldPrivacy', () => {
  it('usa o default quando privacy_map não define', () => {
    expect(fieldPrivacy(baseMember, MEMBER_FIELD.EMAIL)).toBe(PRIVACY_LEVEL.MEMBERS);
    expect(fieldPrivacy(baseMember, MEMBER_FIELD.WHATSAPP)).toBe(PRIVACY_LEVEL.FOLLOWERS);
  });
  it('sobrescreve com privacy_map explícito', () => {
    const m = { ...baseMember, privacy_map: { email: PRIVACY_LEVEL.PUBLIC } };
    expect(fieldPrivacy(m, MEMBER_FIELD.EMAIL)).toBe(PRIVACY_LEVEL.PUBLIC);
  });
});

describe('canViewField', () => {
  it('PUBLIC é visto por qualquer um', () => {
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.TITLE, viewer: null })).toBe(true);
  });
  it('FOLLOWERS exige seguidor ou membro', () => {
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.WHATSAPP, viewer: null })).toBe(false);
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.WHATSAPP, viewer: { isFollower: true } })).toBe(true);
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.WHATSAPP, viewer: { isMemberOfClub: true } })).toBe(true);
  });
  it('MEMBERS exige membro da ONG', () => {
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.EMAIL, viewer: { isFollower: true } })).toBe(false);
    expect(canViewField({ member: baseMember, field: MEMBER_FIELD.EMAIL, viewer: { isMemberOfClub: true } })).toBe(true);
  });
  it('PRIVATE só o próprio membro', () => {
    const m = { ...baseMember, privacy_map: { phone: PRIVACY_LEVEL.PRIVATE } };
    expect(canViewField({ member: m, field: MEMBER_FIELD.PHONE, viewer: { isMemberOfClub: true, uid: 'other' } })).toBe(false);
    expect(canViewField({ member: m, field: MEMBER_FIELD.PHONE, viewer: { isMemberOfClub: true, uid: 'u1' } })).toBe(true);
  });
});

describe('filterMemberForViewer', () => {
  it('remove campos que o viewer não pode ver', () => {
    const out = filterMemberForViewer(baseMember, { viewer: { isFollower: true } });
    // email/phone (members) ocultos; whatsapp (followers) e demais visíveis.
    expect(out.user_email).toBe('');
    expect(out.phone).toBe('');
    expect(out.whatsapp).toBe('31999990000');
    expect(out.user_name).toBe('Maria');
  });
  it('membro da ONG vê tudo (exceto o que é PRIVATE)', () => {
    const out = filterMemberForViewer(baseMember, { viewer: { isMemberOfClub: true, uid: 'other' } });
    expect(out.user_email).toBe('maria@x.com');
    expect(out.phone).toBe('31999990000');
  });
});

describe('normalizePrivacyMap', () => {
  it('preenche todos os campos com default se ausentes', () => {
    const out = normalizePrivacyMap({});
    Object.values(MEMBER_FIELD).forEach((f) => {
      expect(Object.values(PRIVACY_LEVEL)).toContain(out[f]);
    });
  });
  it('mantém valores válidos e substitui inválidos', () => {
    const out = normalizePrivacyMap({ email: 'invalid', whatsapp: PRIVACY_LEVEL.PUBLIC });
    expect(out.email).toBe(MEMBER_FIELD_DEFAULT_PRIVACY[MEMBER_FIELD.EMAIL]);
    expect(out.whatsapp).toBe(PRIVACY_LEVEL.PUBLIC);
  });
});
