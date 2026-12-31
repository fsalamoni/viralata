/** Como pagar um pedido: chave e QR Pix, link do abrigo ou o que combinar. */
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PixQr from '@/components/PixQr';
import { useClipboard } from '@/core/lib/useClipboard';
import { paymentInstructions } from '@/modules/shelter/domain/store/storeCart';

export default function PaymentInstructions({ settings, methodId, amountCents, clubName }) {
  const { copy, copied } = useClipboard();
  const { title, note, pix_key: pixKey, url } = paymentInstructions(settings, methodId);
  return (
    <div className="space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
      <p className="font-semibold text-foreground">{title}</p>
      {pixKey && (
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-background px-2 py-2 text-xs">{pixKey}</code>
          <Button type="button" size="sm" variant="outline" onClick={() => copy(pixKey, 'Chave Pix copiada.')}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />} Copiar
          </Button>
        </div>
      )}
      {pixKey && <PixQr pixKey={pixKey} name={settings.pix_name || clubName} amountCents={amountCents} />}
      {url && (
        <Button asChild size="sm">
          <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" /> Abrir pagamento</a>
        </Button>
      )}
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
