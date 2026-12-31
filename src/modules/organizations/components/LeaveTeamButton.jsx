/** Sair da equipe do abrigo. Quem criou o abrigo não sai: exclui ou passa adiante. */
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { useLeaveClub } from '../hooks/useClubs';

export default function LeaveTeamButton({ club }) {
  const navigate = useNavigate();
  const leave = useLeaveClub(club.id);

  const onClick = async () => {
    const ok = await confirmDialog({
      title: `Sair da equipe de ${club.name}?`,
      description: 'Você perde o acesso ao painel e seus dados saem da página do abrigo. Para voltar, é preciso um novo convite.',
      confirmLabel: 'Sair da equipe',
    });
    if (!ok) return;
    try {
      await leave.mutateAsync();
      toast.success(`Você saiu da equipe de ${club.name}.`);
      navigate(`/organizacoes/${club.id}`);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível sair da equipe. Tente de novo.');
    }
  };

  return (
    <Button size="sm" variant="ghost" className="text-destructive" disabled={leave.isPending} onClick={onClick}>
      <LogOut className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> {leave.isPending ? 'Saindo…' : 'Sair da equipe'}
    </Button>
  );
}
