/**
 * Botão "Denunciar" de anúncios, publicações, tópicos e comentários.
 *
 * O Código de Conduta manda usar este botão. A denúncia vai para a fila do
 * administrador da plataforma, em /admin/denuncias. Não aparece para quem
 * escreveu o conteúdo.
 */
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/core/lib/utils';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useCreateContentReport } from '../hooks/useReports';

const OTHER = 'Outro motivo';
const PET_REASONS = [
  'Fotos ou informações falsas', 'Suspeita de maus-tratos', 'Golpe ou fraude', 'Pet duplicado', OTHER,
];
const TEXT_REASONS = [
  'Ofensa, assédio ou ameaça', 'Golpe ou fraude', 'Informação falsa', 'Propaganda ou spam',
  'Conteúdo impróprio ou ilegal', OTHER,
];

/**
 * @param {object} props
 * @param {'pet'|'post'|'topic'|'comment'|'message'} props.type
 * @param {string} props.targetId
 * @param {string} [props.targetName] nome do pet ou de quem escreveu
 * @param {string} [props.excerpt] texto denunciado, guardado caso seja apagado
 * @param {string} [props.authorId] quem publicou (não vê o botão)
 * @param {boolean} [props.showLabel] mostra a palavra "Denunciar" ao lado do ícone
 */
export function ReportButton({ authorId, showLabel = false, className, ...report }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  if (authorId && authorId === user?.uid) return null;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={showLabel ? 'sm' : 'icon'}
        onClick={() => (user?.uid ? setOpen(true) : navigate('/login', { state: { from: location } }))}
        aria-label={showLabel ? undefined : 'Denunciar'}
        title="Denunciar"
        className={cn('text-muted-foreground hover:text-destructive', className)}
        data-testid="report-button"
      >
        <Flag className={cn('h-4 w-4', showLabel && 'mr-2')} aria-hidden="true" />
        {showLabel && 'Denunciar'}
      </Button>
      <ReportDialog {...report} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Janela da denúncia, para quem abre por um menu em vez do botão. */
export function ReportDialog({ type, targetId, targetName, excerpt, open, onOpenChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const report = useCreateContentReport();

  async function send() {
    if (reason === OTHER && !details.trim()) {
      toast.error('Conte qual é o motivo.');
      return;
    }
    try {
      await report.mutateAsync({
        type, targetId, targetName, excerpt, reason, details, path: location.pathname,
      });
      toast.success('Denúncia enviada. A administração vai analisar.', {
        action: { label: 'Acompanhar', onClick: () => navigate('/denuncias/nova') },
      });
      onOpenChange(false);
      setReason('');
      setDetails('');
    } catch {
      toast.error('Não foi possível enviar. Tente novamente.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Denunciar</DialogTitle>
          <DialogDescription>
            {targetName ? `Sobre ${targetName}. ` : ''}
            Só a administração da plataforma vê a denúncia.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Qual é o motivo?</legend>
          {(type === 'pet' ? PET_REASONS : TEXT_REASONS).map((r) => (
            <label
              key={r}
              className={cn(
                'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm transition-colors',
                reason === r ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/40',
              )}
            >
              <input
                type="radio"
                name="report-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="h-4 w-4 accent-primary"
              />
              {r}
            </label>
          ))}
        </fieldset>

        <div>
          <label htmlFor="report-details" className="mb-1 block text-sm font-semibold">
            Detalhes {reason !== OTHER && '(opcional)'}
          </label>
          <Textarea
            id="report-details"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Conte o que aconteceu"
            rows={3}
            maxLength={500}
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={send} disabled={!reason || report.isPending} aria-busy={report.isPending}>
            {report.isPending ? 'Enviando…' : 'Enviar denúncia'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
