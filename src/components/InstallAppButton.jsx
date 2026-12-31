import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { usePwaInstall } from '@/core/pwa/usePwaInstall';

const IOS_STEPS = [
  'Abra a Viralata no Safari.',
  'Toque em Compartilhar (o quadrado com a seta para cima).',
  'Escolha "Adicionar à Tela de Início" e confirme em "Adicionar".',
];
const OTHER_STEPS = [
  'Abra o menu do navegador (os três pontinhos).',
  'Toque em "Instalar app" ou "Adicionar à tela inicial".',
  'Confirme. O ícone da Viralata aparece com os outros aplicativos.',
];

/**
 * Coloca a Viralata na tela inicial, sem loja de aplicativos. Abre a instalação
 * do navegador quando ele oferece; senão, mostra o passo a passo. Some quando a
 * pessoa já está usando o app instalado.
 */
export default function InstallAppButton({ label = 'Instalar o app', ...buttonProps }) {
  const { installed, canPrompt, isIOS, promptInstall } = usePwaInstall();
  const [open, setOpen] = useState(false);

  if (installed) return null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        {...buttonProps}
        onClick={() => (canPrompt ? promptInstall() : setOpen(true))}
      >
        <Download className="mr-2 h-4 w-4" aria-hidden="true" />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Instalar o app</DialogTitle>
            <DialogDescription>
              A Viralata fica na tela inicial do aparelho, sem loja de aplicativos.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm">
            {(isIOS ? IOS_STEPS : OTHER_STEPS).map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
