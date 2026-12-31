import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { Toaster } from 'sonner';
import { useToast } from './use-toast';

describe('useToast', () => {
  it('mostra título e descrição no formato de objeto, sem derrubar a tela', async () => {
    render(<Toaster />);
    const { toast } = useToast();
    act(() => { toast({ title: 'Salvo', description: 'Tudo certo' }); });
    act(() => { toast({ title: 'Falhou', variant: 'destructive' }); });
    expect(await screen.findByText('Salvo')).toBeTruthy();
    expect(screen.getByText('Tudo certo')).toBeTruthy();
    expect(screen.getByText('Falhou').closest('[data-type="error"]')).toBeTruthy();
  });

  it('continua aceitando texto e os atalhos do sonner', async () => {
    render(<Toaster />);
    const { toast } = useToast();
    act(() => { toast('Texto simples'); toast.success('Deu certo'); });
    expect(await screen.findByText('Texto simples')).toBeTruthy();
    expect(screen.getByText('Deu certo')).toBeTruthy();
  });
});
