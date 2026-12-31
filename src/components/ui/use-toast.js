/**
 * useToast: aceita a forma do shadcn/ui, `toast({ title, description, variant })`,
 * e as do sonner, `toast('texto')` e `toast.success('texto')`.
 *
 * O sonner recebe o texto como primeiro argumento. Passar o objeto direto
 * fazia o React tentar desenhar o objeto e derrubava o app inteiro.
 */
import { isValidElement } from 'react';
import { toast as sonnerToast } from 'sonner';

function show(message, options) {
  if (!message || typeof message !== 'object' || isValidElement(message)) return sonnerToast(message, options);
  const { title, description, variant, ...rest } = message;
  const send = variant === 'destructive' ? sonnerToast.error : sonnerToast;
  return send(title ?? description, title ? { ...rest, description } : rest);
}

const toast = Object.assign(show, sonnerToast);

export function useToast() {
  return { toast, dismiss: sonnerToast.dismiss, toasts: [] };
}
