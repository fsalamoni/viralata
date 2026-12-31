import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const svc = vi.hoisted(() => ({
  configured: true, on: false, enablePush: vi.fn(), disablePush: vi.fn(),
}));
vi.mock('../services/fcmService', () => ({
  isPushConfigured: () => svc.configured,
  isPushSupported: () => true,
  isPushOn: () => svc.on,
  enablePush: svc.enablePush,
  disablePush: svc.disablePush,
}));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => true }));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: { success: vi.fn(), error: vi.fn() } }) }));

import { PushToggle } from './PushToggle';

vi.stubGlobal('Notification', { permission: 'default' });
afterEach(() => { cleanup(); Object.assign(svc, { configured: true, on: false }); vi.clearAllMocks(); });

describe('PushToggle', () => {
  it('não aparece sem a chave do push', () => {
    svc.configured = false;
    const { container } = render(<PushToggle uid="u1" />);
    expect(container.innerHTML).toBe('');
  });

  it('só pede permissão depois do toque e explica o bloqueio', async () => {
    svc.enablePush.mockResolvedValue('denied');
    render(<PushToggle uid="u1" />);
    expect(svc.enablePush).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('switch'));
    expect(svc.enablePush).toHaveBeenCalledWith('u1');
    await waitFor(() => expect(screen.getByText(/estão bloqueados/)).toBeTruthy());
  });

  it('o convite some para quem já ligou', () => {
    svc.on = true;
    // `on` inicial verdadeiro: no convite não há o que oferecer.
    const { container } = render(<PushToggle uid="u1" invite />);
    expect(container.innerHTML).toBe('');
  });
});
