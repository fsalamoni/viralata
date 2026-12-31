import { describe, expect, it } from 'vitest';
import {
  isAdopterProfileComplete, isBasicProfileComplete, isProfileReadyFor, missingSteps,
} from './profileCompletion';

const NEW = { full_name: 'Maria Silva' };
const BASIC = { ...NEW, city: 'São Paulo', state: 'SP' };
const HOME = { housing_type: 'apartment_screened', daily_walks: 'short', budget_level: 'moderate' };

describe('perfil básico e de adotante', () => {
  it('nome e cidade bastam para usar a plataforma', () => {
    expect(isBasicProfileComplete(null)).toBe(false);
    expect(isBasicProfileComplete(NEW)).toBe(false);
    expect(isBasicProfileComplete({ ...BASIC, state: ' ' })).toBe(false);
    expect(isBasicProfileComplete(BASIC)).toBe(true);
  });

  it('adotante precisa também da casa e do aceite dos termos', () => {
    expect(isAdopterProfileComplete({ ...BASIC, ...HOME })).toBe(false);
    expect(isAdopterProfileComplete({ ...BASIC, lgpd_consent: true })).toBe(false);
    expect(isAdopterProfileComplete({ ...BASIC, ...HOME, lgpd_consent: true })).toBe(true);
    expect(isAdopterProfileComplete({ ...BASIC, ...HOME, lgpd_consent_at: '2026-05-13T00:00:00.000Z' })).toBe(true);
    expect(isAdopterProfileComplete({ ...BASIC, ...HOME, budget_level: '', lgpd_consent: true })).toBe(false);
  });
});

describe('o que cada página pede', () => {
  it('só o feed e o radar pedem as perguntas da casa', () => {
    ['/organizacoes/criar', '/meus-pets', '/voluntarios/seja', '/perfil', '/feedback', '/quero-adotar/p1'].forEach((path) => {
      expect(isProfileReadyFor(BASIC, path)).toBe(true);
      expect(isProfileReadyFor(NEW, path)).toBe(false);
    });
    ['/feed', '/feed?especie=cao', '/radar'].forEach((path) => {
      expect(isProfileReadyFor(BASIC, path)).toBe(false);
      expect(isProfileReadyFor({ ...BASIC, ...HOME }, path)).toBe(true);
    });
  });

  it('pergunta só o que falta', () => {
    expect(missingSteps(NEW)).toEqual(['about']);
    expect(missingSteps(BASIC)).toEqual([]);
    expect(missingSteps(NEW, { home: true })).toEqual(['about', 'housing', 'walks', 'household', 'budget']);
    expect(missingSteps(BASIC, { home: true })).toEqual(['housing', 'walks', 'household', 'budget']);
    expect(missingSteps({ ...BASIC, ...HOME, budget_level: '' }, { home: true })).toEqual(['budget']);
  });
});
