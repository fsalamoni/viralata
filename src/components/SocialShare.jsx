/**
 * Botão "Compartilhar": abre a folha do próprio celular; onde ela não existe
 * (a maioria dos computadores), uma janela com WhatsApp, Facebook, X e o link.
 * Só compartilha o endereço público (`path`), nunca o da tela em que a pessoa está.
 */
import { useState } from 'react';
import { Check, Copy, Facebook, MessageCircle, Share2, Twitter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useClipboard } from '@/core/lib/useClipboard';

export function SocialShare({ path, title, text = title, variant = 'default' }) {
  const [open, setOpen] = useState(false);
  const { copy, copied } = useClipboard();
  const url = `${window.location.origin}${path}`;
  const q = encodeURIComponent;
  const targets = [
    { label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${q(`${text}\n${url}`)}` },
    { label: 'Facebook', icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${q(url)}` },
    { label: 'X', icon: Twitter, href: `https://twitter.com/intent/tweet?text=${q(text)}&url=${q(url)}` },
  ];

  const share = () => {
    // Fechar a folha sem escolher nada também rejeita: não é erro.
    if (navigator.share) navigator.share({ title, text, url }).catch(() => {});
    else setOpen(true);
  };

  return (
    <>
      {variant === 'icon' ? (
        <Button variant="ghost" size="icon" onClick={share} aria-label={`Compartilhar ${title}`}><Share2 className="h-4 w-4" /></Button>
      ) : (
        <Button variant="outline" onClick={share}><Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Compartilhar</Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Compartilhar</DialogTitle>
            <DialogDescription>{title}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            {targets.map(({ label, icon: Icon, href }) => (
              <a
                key={label} href={href} target="_blank" rel="noopener noreferrer"
                className="flex flex-col items-center gap-1 rounded-xl border border-border p-4 text-sm font-medium text-foreground transition-colors hover:border-primary/50"
              >
                <Icon className="h-6 w-6 text-primary" aria-hidden="true" /> {label}
              </a>
            ))}
          </div>
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Link" onFocus={(e) => e.target.select()} />
            <Button variant="outline" className="shrink-0" onClick={() => copy(url, 'Link copiado.')}>
              {copied ? <Check className="mr-1.5 h-4 w-4" aria-hidden="true" /> : <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />} Copiar link
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default SocialShare;
