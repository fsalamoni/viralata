/** Quem demonstrou interesse no pet: ler as respostas, conversar e escolher quem adota. */
import { Check, MessageCircle, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { getOrCreateDirectConversation } from '@/modules/chat/services/chatService';
import ApplicantAnswers from '@/modules/shelter/components/ApplicantAnswers';
import { WhatsAppLink, normalizePhoneToWhatsApp } from '@/modules/users/components/WhatsAppLink';
import { hasQuestions } from '../domain/adoptionForm';
import { petDisplayName } from '../domain/petSummary';
import { useCompleteAdoption, useUpdateInterestStatus } from '../hooks/usePets';
import RatingSummary from './RatingSummary';

const STATUS = {
  adopted: { label: 'Adotou', tone: 'bg-primary/10 text-primary' },
  pending: { label: 'Aguardando resposta', tone: 'bg-highlight/25 text-highlight-foreground dark:text-highlight' },
  chat_opened: { label: 'Em conversa', tone: 'bg-secondary text-secondary-foreground' },
  rejected: { label: 'Recusado', tone: 'bg-muted text-muted-foreground' },
};
const ORDER = Object.keys(STATUS);

/** `canChoose` falso: só conversa. É o caso do abrigo, que escolhe pelo pedido de adoção. */
export default function InterestPanel({ pet, interests, canChoose = true }) {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const updateStatus = useUpdateInterestStatus();
  const completeAdoption = useCompleteAdoption();
  const busy = updateStatus.isPending || completeAdoption.isPending;
  const petName = petDisplayName(pet);
  const petForm = hasQuestions(pet.adoption_form) ? pet.adoption_form : null;

  const people = interests
    .map((it) => ({ ...it, state: pet.adopted_by === it.user_id ? 'adopted' : it.status }))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));

  async function attempt(run, failed) {
    try {
      return await run();
    } catch (err) {
      console.error('[InterestPanel]', err?.message || err);
      toast.error(failed);
      return undefined;
    }
  }

  const openChat = (person) => attempt(async () => {
    const conversationId = await getOrCreateDirectConversation(
      user,
      userProfile,
      { uid: person.user_id, name: person.user_name, photo_url: person.user_photo },
      { pet_id: pet.id, pet_title: petName },
    );
    // A mudança avisa a pessoa: só na primeira conversa.
    if (!['chat_opened', 'adopted'].includes(person.state)) {
      await updateStatus.mutateAsync({ petId: pet.id, userId: person.user_id, status: 'chat_opened', conversationId });
    }
    navigate(`/chat?c=${conversationId}`);
  }, 'Não foi possível abrir a conversa. Tente de novo.');

  async function reject(person) {
    if (!(await confirmDialog({ title: `Recusar ${person.user_name}?`, description: 'A pessoa recebe um aviso.', confirmLabel: 'Recusar' }))) return;
    await attempt(async () => {
      await updateStatus.mutateAsync({ petId: pet.id, userId: person.user_id, status: 'rejected' });
      toast.success('Recusado. A pessoa foi avisada.');
    }, 'Não foi possível recusar. Tente de novo.');
  }

  async function choose(person) {
    const ok = await confirmDialog({
      title: `${person.user_name} vai adotar ${petName}?`,
      description: 'O pet sai da busca e os outros interessados recebem um aviso.',
      confirmLabel: 'Confirmar adoção',
    });
    if (!ok) return;
    await attempt(async () => {
      await completeAdoption.mutateAsync({ petId: pet.id, adoptedByUid: person.user_id });
      toast.success(`Adoção registrada. Que ${petName} seja feliz!`);
    }, 'Não foi possível registrar a adoção. Tente de novo.');
  }

  if (people.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Ninguém demonstrou interesse ainda. Compartilhe a página do pet para mais gente conhecer.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {people.map((person) => {
        const { label, tone } = STATUS[person.state] || STATUS.pending;
        const open = ['pending', 'chat_opened'].includes(person.state);
        // Com o pet adotado, só faz sentido falar com quem adotou.
        const canTalk = !pet.adopted_by || person.state === 'adopted';
        const phone = person.applicant_form?.phone;
        return (
          <li key={person.id} className="rounded-3xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Avatar className="h-11 w-11 shrink-0">
                {person.user_photo && <AvatarImage src={person.user_photo} alt="" />}
                <AvatarFallback>{person.user_name?.[0]?.toUpperCase() || '?'}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="break-words font-bold text-foreground">{person.user_name || 'Sem nome'}</p>
                <RatingSummary uid={person.user_id} />
              </div>
              <Badge className={`shrink-0 ${tone}`}>{label}</Badge>
            </div>

            {(person.applicant_form || (petForm && person.form_answers)) && (
              <div className="mt-4">
                <ApplicantAnswers form={person.applicant_form} petForm={petForm} formAnswers={petForm ? person.form_answers : null} />
              </div>
            )}

            {canTalk && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => openChat(person)}>
                  <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden="true" /> Conversar
                </Button>
                {normalizePhoneToWhatsApp(phone) && (
                  <WhatsAppLink phone={phone} message={`Olá, ${person.user_name}! Sobre ${petName}, no Viralata:`} />
                )}
                {open && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => reject(person)}>
                    <X className="mr-1.5 h-4 w-4" aria-hidden="true" /> Recusar
                  </Button>
                )}
                {open && canChoose && (
                  <Button size="sm" className="sm:ml-auto" disabled={busy} onClick={() => choose(person)}>
                    <Check className="mr-1.5 h-4 w-4" aria-hidden="true" /> Escolher para adotar
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
