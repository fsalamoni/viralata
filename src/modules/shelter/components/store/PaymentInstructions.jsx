/** Como pagar um pedido: chave e QR Pix, link do abrigo ou texto do combinado. */
import React from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PixQr from '@/components/PixQr';
import { useClipboard } from '@/core/lib/useClipboard';
import { resolvePaymentInstructions } from '@/modules/shelter/domain/store/storeCart';

export default function PaymentInstructions({ settings, methodId, amountCents, clubName }) {
  const { copy, copied } = useClipboard();
  const ins = resolvePaymentInstructions(settings, methodId);
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-sm">
      <p className="font-semibold text-foreground">{ins.title}</p>
      {ins.pix_key && (
        <div className="mt-1.5 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 text-xs">{ins.pix_key}</code>
          <Button type="button" size="sm" variant="outline" onClick={() => copy(ins.pix_key, 'Chave Pix copiada.')}>
            {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />} Copiar
          </Button>
        </div>
      )}
      {ins.pix_key && <PixQr pixKey={ins.pix_key} name={settings?.pix_name || clubName} amountCents={amountCents} />}
      {ins.url && (
        <Button asChild size="sm" className="mt-2">
          <a href={ins.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1.5 h-4 w-4" /> Abrir pagamento</a>
        </Button>
      )}
      {ins.note && <p className="mt-1.5 text-xs text-muted-foreground">{ins.note}</p>}
    </div>
  );
}
