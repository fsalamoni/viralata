import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { normalizeAppearance } from '@/core/domain/appearance';
import { setPreviewAppearance, setPublishedAppearance, notice, useAppearance, useSiteText } from './appearanceStore';

const blue = normalizeAppearance({ colors: { light: { primary: '210 80% 40%' } }, texts: { 'pets.titulo': 'Ache um amigo' } });
const css = () => document.getElementById('viralata-appearance')?.textContent || '';
afterEach(() => act(() => setPublishedAppearance(null)));

describe('aparência em uso', () => {
  it('a prévia vale só enquanto existe, por cima da publicada', () => {
    const { result } = renderHook(() => ({ ...useAppearance(), t: useSiteText() }));
    expect(result.current.t('pets.titulo')).toBe('Encontre seu novo melhor amigo');
    expect(result.current.t('pets.frase', 'outra')).toBe('outra');

    act(() => setPublishedAppearance(blue));
    expect(result.current.t('pets.titulo')).toBe('Ache um amigo');
    expect(css()).toContain('210 80% 40%');
    expect(localStorage.getItem('viralata-appearance')).toContain('210 80% 40%');

    act(() => setPreviewAppearance({ colors: { light: { primary: '120 80% 20%' } } }));
    expect(css()).toContain('120 80% 20%');
    expect(result.current.published).toEqual(blue);
    act(() => setPreviewAppearance(null));
    expect(css()).toContain('210 80% 40%');
  });

  it('com o recurso desligado, some tudo, inclusive a prévia esquecida', () => {
    act(() => { setPublishedAppearance(blue); setPreviewAppearance(blue); });
    act(() => setPublishedAppearance(null));
    expect(css()).toBe('');
    expect(localStorage.getItem('viralata-appearance')).toBeNull();
    expect(sessionStorage.getItem('viralata-appearance-preview')).toBeNull();
  });

  it('o aviso automático usa o texto publicado, nunca a prévia', () => {
    const novo = (titulo) => ({ ...blue, texts: { 'aviso.adocao.novo.titulo': titulo } });
    const values = { pessoa: 'Ana', pet: 'Mel' };
    expect(notice('adocao.novo', values)).toEqual({ title: 'Novo pedido de adoção', message: 'Ana quer adotar Mel.' });
    act(() => { setPublishedAppearance(novo('Oba, {pet}!')); setPreviewAppearance(novo('Rascunho')); });
    expect(notice('adocao.novo', values).title).toBe('Oba, Mel!');
  });
});
