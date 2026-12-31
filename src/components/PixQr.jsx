import { useMemo } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QrCode } from '@/components/ui/qr-code';
import { useClipboard } from '@/core/lib/useClipboard';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { buildPixPayload } from '@/core/lib/pix';

/**
 * QR Code e "copia e cola" gerados da chave PIX (flag PIX_QR_V1). Não processa
 * pagamento: o dinheiro vai direto para a chave da ONG. Some quando a chave não
 * é reconhecida com segurança; a chave em texto continua na tela.
 */
export default function PixQr({ pixKey, name, city, amountCents }) {
  const enabled = useFeatureFlag(FEATURE_FLAG.PIX_QR_V1);
  const { copy, copied } = useClipboard();
  const payload = useMemo(
    () => (enabled ? buildPixPayload({ key: pixKey, name, city, amountCents }) : null),
    [enabled, pixKey, name, city, amountCents],
  );
  if (!payload) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <QrCode value={payload} size={144} className="rounded-md border border-border bg-white p-1" />
      <div className="min-w-0 flex-[1_1_12rem] space-y-2">
        <p className="text-xs text-muted-foreground">
          Aponte a câmera do app do banco ou copie o código. Confira o nome de quem recebe antes de confirmar.
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => copy(payload, 'Código PIX copiado!')}>
          {copied ? <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
          Copiar código PIX
        </Button>
      </div>
    </div>
  );
}
