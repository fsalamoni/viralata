/** Cartaz com o QR de presença, pronto para imprimir e colar na entrada. */
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { presencePath } from '@/modules/shelter/domain/operational/volunteerPresence';

const WIDTH = 1240;
const HEIGHT = 1754; // A4 a 150 dpi

async function drawPoster(url, clubName) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, { width: 860, margin: 1 });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = 'black';
  ctx.textAlign = 'center';
  const line = (text, y, font) => { ctx.font = `${font} system-ui, sans-serif`; ctx.fillText(text, WIDTH / 2, y, WIDTH - 140); };
  line(clubName, 190, 'bold 84px');
  line('Voluntário, registre sua presença', 300, '56px');
  ctx.drawImage(qr, (WIDTH - qr.width) / 2, 400);
  line('Aponte a câmera do celular ao chegar', 1400, 'bold 56px');
  line('e de novo na hora de ir embora.', 1480, 'bold 56px');
  line('viralata.web.app', 1640, '40px');
  return canvas.toDataURL('image/png');
}

export function PresenceQrDialog({ clubId, clubName, open, onOpenChange }) {
  const [poster, setPoster] = useState(null);
  const url = `${window.location.origin}${presencePath(clubId)}`;

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    drawPoster(url, clubName || 'Abrigo')
      .then((image) => { if (!cancelled) setPoster(image); })
      .catch(() => toast.error('Não foi possível gerar o cartaz. Tente de novo.'));
    return () => { cancelled = true; };
  }, [open, url, clubName]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado.');
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>QR de presença</DialogTitle>
          <DialogDescription>
            Imprima e cole na entrada. O voluntário aponta a câmera ao chegar e ao sair, e as horas aparecem em Participações.
          </DialogDescription>
        </DialogHeader>
        {poster
          ? <img src={poster} alt={`Cartaz com o QR de presença de ${clubName || 'seu abrigo'}`} className="mx-auto max-h-[45vh] rounded-xl border border-border" />
          : <Skeleton className="mx-auto h-72 w-52 rounded-xl" />}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild={Boolean(poster)} disabled={!poster}>
            {poster
              ? <a href={poster} download="qr-de-presenca.png"><Download className="mr-2 h-4 w-4" aria-hidden="true" /> Baixar cartaz</a>
              : <span>Gerando</span>}
          </Button>
          <Button variant="outline" onClick={copy}>
            <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copiar link
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
