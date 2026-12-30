import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import EventActions from './EventActions';
import PixQr from './PixQr';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => flag.on }));

const start = '2026-08-01T14:00';

describe('EventActions e PixQr', () => {
  beforeEach(() => { flag.on = true; });

  it('flag desligada: nada aparece', () => {
    flag.on = false;
    const { container } = render(<><EventActions id="e" location="Praça" start={start} /><PixQr pixKey="a@b.org" /></>);
    expect(container.innerHTML).toBe('');
  });

  it('mostra rota e agenda', () => {
    render(<EventActions id="e" location="Praça da Matriz, 1 & 2" start={start} />);
    expect(screen.getByRole('link', { name: /como chegar/i }).getAttribute('href')).toContain('destination=Pra%C3%A7a%20da%20Matriz%2C%201%20%26%202');
    expect(screen.getByRole('button', { name: /adicionar à agenda/i })).toBeTruthy();
  });

  it('evento online não oferece rota', () => {
    render(<EventActions id="e" location="Online (Meet)" start={start} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('PIX: gera o QR da chave e some quando não reconhece a chave', async () => {
    const { rerender, container } = render(<PixQr pixKey="pix@ong.org" name="ONG" amountCents={1000} />);
    expect((await screen.findByAltText('QR Code')).getAttribute('src')).toMatch(/^data:image\/png/);
    rerender(<PixQr pixKey="falar com a Ana" name="ONG" />);
    expect(container.innerHTML).toBe('');
  });
});
