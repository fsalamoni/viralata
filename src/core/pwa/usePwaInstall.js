import { useEffect, useState } from 'react';

function detectIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOSDevice = /iphone|ipad|ipod/i.test(ua);
  // iPadOS recente se identifica como Mac, mas tem touch.
  const isIPadOS = /macintosh/i.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document;
  return isIOSDevice || isIPadOS;
}

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  const mql = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(mql || window.navigator.standalone);
}

// O navegador avisa uma vez só: guardar fora do componente, para todos os botões.
// Só escuta quando existe um botão na tela, porque preventDefault esconde o
// convite do próprio navegador.
let deferredPrompt = null;
const listeners = new Set();
const setPrompt = (event) => {
  deferredPrompt = event;
  listeners.forEach((notify) => notify());
};
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    setPrompt(e);
  });
  window.addEventListener('appinstalled', () => setPrompt(null));
}

/**
 * Instalação do app pelo navegador.
 * - installed: já está rodando como app.
 * - canPrompt: o navegador abre a instalação sozinho (Android, Chrome, Edge).
 * - isIOS: precisa do passo a passo (o Safari não abre a instalação).
 */
export function usePwaInstall() {
  const [, refresh] = useState(0);
  useEffect(() => {
    listen();
    const notify = () => refresh((n) => n + 1);
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, []);

  async function promptInstall() {
    if (!deferredPrompt) return null;
    const event = deferredPrompt;
    event.prompt();
    const choice = await event.userChoice.catch(() => null);
    setPrompt(null);
    return choice?.outcome ?? null;
  }

  return {
    installed: detectStandalone(),
    canPrompt: Boolean(deferredPrompt),
    isIOS: detectIOS(),
    promptInstall,
  };
}
