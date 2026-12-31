import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import InstallAppButton from './InstallAppButton';

async function mount() {
  const box = document.body.appendChild(document.createElement('div'));
  await act(async () => { createRoot(box).render(<InstallAppButton />); });
  return box;
}

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('InstallAppButton', () => {
  it('mostra o passo a passo quando o navegador não oferece a instalação', async () => {
    const box = await mount();
    await act(async () => { box.querySelector('button').click(); });
    expect(document.body.textContent).toContain('Adicionar à tela inicial');
  });

  it('abre a instalação do navegador quando ele oferece', async () => {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: vi.fn(), userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    const box = await mount();
    await act(async () => { window.dispatchEvent(event); });
    await act(async () => { box.querySelector('button').click(); });
    expect(event.prompt).toHaveBeenCalled();
  });

  it('some no app já instalado', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} });
    expect((await mount()).innerHTML).toBe('');
  });
});
