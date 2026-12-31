import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SocialShare } from './SocialShare';

const props = { path: '/pet/p1', title: 'Rex', text: 'Conheça Rex' };

describe('SocialShare', () => {
  afterEach(() => { delete navigator.share; });

  it('no celular, abre a folha do aparelho com o endereço público', () => {
    navigator.share = vi.fn().mockRejectedValue(new Error('cancelou'));
    render(<SocialShare {...props} variant="icon" />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar Rex' }));
    expect(navigator.share).toHaveBeenCalledWith({ title: 'Rex', text: 'Conheça Rex', url: `${window.location.origin}/pet/p1` });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('sem a folha, oferece as redes e o link para copiar', () => {
    render(<SocialShare {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toContain(encodeURIComponent('/pet/p1'));
    expect(screen.getByLabelText('Link').value).toBe(`${window.location.origin}/pet/p1`);
  });
});
