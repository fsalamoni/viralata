import { describe, it, expect } from 'vitest';
import { SHELTER_FEATURE_FLAG as F } from '@/modules/shelter/domain/constants';
import { ADMIN_MENU, resolveTab, visibleMenu } from './adminTabs';

const ALL = { admin: true, ombud: true, animals: true, feed: true, donations: true, finance: true, team: true, chat: true, volunteers: true };
const keys = (menu) => menu.flatMap((g) => g.tabs.map((t) => t.key));
const full = visibleMenu(ALL, () => true);

describe('visibleMenu', () => {
  it('quem administra, com tudo ligado, vê todas as abas', () => {
    expect(keys(full)).toEqual(keys(ADMIN_MENU));
  });

  it('sem permissão nenhuma sobram o início, as tarefas e os eventos', () => {
    expect(keys(visibleMenu({}, () => true))).toEqual(['overview', 'tasks', 'events']);
  });

  it('quem cuida dos animais não vê dinheiro, equipe nem ajustes', () => {
    const seen = keys(visibleMenu({ animals: true }, () => true));
    expect(seen).toContain('applications');
    expect(seen).toContain('health');
    ['donations', 'finance', 'team', 'general', 'certificates', 'announcements'].forEach((k) => expect(seen).not.toContain(k));
  });

  it('flag desligada tira a aba, e a base do abrigo desligada tira todas que dependem dela', () => {
    expect(keys(visibleMenu(ALL, (f) => f !== F.SHELTER_CERTIFICATES_V1))).not.toContain('certificates');
    expect(keys(visibleMenu(ALL, (f) => f !== F.SHELTER_FOUNDATION)))
      .toEqual(['overview', 'animals', 'team', 'feed', 'chat', 'events', 'donations', 'general']);
  });

  it('cada chave do endereço aponta para uma aba só', () => {
    const all = ADMIN_MENU.flatMap((g) => g.tabs.flatMap((t) => [t.key, ...(t.views || []).map((v) => v.key)]));
    expect(new Set(all).size).toBe(all.length);
    expect(all).not.toContain(undefined);
  });
});

describe('resolveTab', () => {
  const open = (raw, menu = full) => {
    const { group, tab, view } = resolveTab(raw, menu);
    return [group.key, tab.key, view?.key];
  };

  it('abre a aba e a visão pela chave', () => {
    expect(open('applications')).toEqual(['pets', 'applications', undefined]);
    expect(open('health')).toEqual(['pets', 'health', 'ops_medications']);
    expect(open('ops_vet_visits')).toEqual(['pets', 'health', 'ops_vet_visits']);
  });

  it('avisos já enviados, no formato antigo, continuam abrindo a aba certa', () => {
    expect(open('operational:applications')[1]).toBe('applications');
    expect(open('operational:ops_care_log')).toEqual(['pets', 'health', 'ops_care_log']);
    expect(open('people:foster')[1]).toBe('foster');
    expect(open('people:volunteers')).toEqual(['staff', 'volunteers', 'roster']);
    expect(open('engagement:chat')[1]).toBe('chat');
    expect(open('finance:shelter_finance')[1]).toBe('finance');
    expect(open('settings:general')[1]).toBe('general');
    expect(open('settings')[1]).toBe('general');
    expect(open('operational')[1]).toBe('animals');
    expect(open('operational:indicators')[1]).toBe('numbers');
  });

  it('aba inexistente ou sem permissão cai no início', () => {
    expect(open(null)).toEqual(['home', 'overview', undefined]);
    expect(open('nada')).toEqual(['home', 'overview', undefined]);
    expect(open('finance', visibleMenu({ animals: true }, () => true))).toEqual(['home', 'overview', undefined]);
  });
});
