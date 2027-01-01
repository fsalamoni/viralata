/**
 * A aparência em uso nesta aba: a publicada ou, para quem está editando, a prévia.
 *
 * Fica fora do React para valer já no primeiro desenho: a última publicada é guardada
 * no aparelho, senão o site abriria com as cores padrão e trocaria logo depois.
 */
import { useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { EMPTY_APPEARANCE, appearanceCss, normalizeAppearance } from '@/core/domain/appearance';
import { SITE_TEXT_DEFAULT, fillFields } from '@/core/domain/siteTexts';

const SAVED = 'viralata-appearance';
const PREVIEW = 'viralata-appearance-preview';
const listeners = new Set();

const storage = (kind) => { try { return globalThis[kind]; } catch { return null; } };
function read(kind, key) {
  try { const raw = storage(kind)?.getItem(key); return raw ? normalizeAppearance(JSON.parse(raw)) : null; } catch { return null; }
}
function write(kind, key, value) {
  try { if (value) storage(kind)?.setItem(key, JSON.stringify(value)); else storage(kind)?.removeItem(key); } catch { /* modo privado: vale só nesta visita */ }
}

let state = { published: read('localStorage', SAVED) || EMPTY_APPEARANCE, preview: read('sessionStorage', PREVIEW) };

function apply() {
  if (typeof document === 'undefined') return;
  const css = appearanceCss(state.preview || state.published);
  let style = document.getElementById(SAVED);
  if (!style) {
    if (!css) return;
    style = document.createElement('style');
    style.id = SAVED;
    document.head.append(style);
  }
  style.textContent = css;
}
function update(next) {
  state = { ...state, ...next };
  apply();
  listeners.forEach((notify) => notify());
}
apply();

/** O que está publicado, vindo das configurações. `null` com o recurso desligado: volta ao padrão. */
export function setPublishedAppearance(appearance) {
  write('localStorage', SAVED, appearance);
  // Recurso desligado derruba também a prévia esquecida na aba.
  if (!appearance) write('sessionStorage', PREVIEW, null);
  update({ published: appearance || EMPTY_APPEARANCE, ...(appearance ? {} : { preview: null }) });
}

/** Mostra `appearance` só nesta aba. `null` encerra a prévia. */
export function setPreviewAppearance(appearance) {
  const preview = appearance ? normalizeAppearance(appearance) : null;
  write('sessionStorage', PREVIEW, preview);
  update({ preview });
}

const subscribe = (notify) => { listeners.add(notify); return () => listeners.delete(notify); };
const snapshot = () => state;

/** @returns {{ appearance: object, published: object, preview: object|null }} `appearance` é a que está na tela. */
export function useAppearance() {
  const now = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { appearance: now.preview || now.published, published: now.published, preview: now.preview };
}

/** `t('pets.titulo')`: o texto escolhido pela administração ou o padrão. `fallback` troca o padrão. */
export function useSiteText() {
  const { texts } = useAppearance().appearance;
  return (key, fallback = SITE_TEXT_DEFAULT[key]) => texts[key] || fallback;
}

/**
 * Título e texto de um aviso automático. Usa só o que está publicado: a prévia de
 * quem está editando não pode sair em aviso para outra pessoa.
 * @returns {{ title: string, message: string }}
 */
export function notice(key, values = {}) {
  const text = (part) => fillFields(state.published.texts[`aviso.${key}.${part}`] || SITE_TEXT_DEFAULT[`aviso.${key}.${part}`] || '', values);
  return { title: text('titulo'), message: text('texto') };
}

/** Página que some para quem já entrou, aberta pela administração com `?previa=1` para ver a prévia. */
export const usePreviewPage = () => {
  const { search } = useLocation();
  return Boolean(useAppearance().preview) && new URLSearchParams(search).has('previa');
};
