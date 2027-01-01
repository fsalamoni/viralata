/** /voluntarios: o que dá para fazer, como começar e as dúvidas mais comuns. */
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Home } from 'lucide-react';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import WaysToHelp from '@/modules/shelter/components/WaysToHelp';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';
import { useSiteText } from '@/core/lib/appearanceStore';

const STEPS = [
  ['Leia e aceite o termo', 'Vale para todos os abrigos e você só aceita uma vez.'],
  ['Conte como pode ajudar', 'O que gosta de fazer e em que dias. Leva poucos minutos.'],
  ['Escolha o abrigo', 'Pode ser mais de um.'],
  ['Marque uma escala', 'No dia, registre a chegada e a saída pelo celular.'],
];

const faq = (hoursPdf) => [
  ['Preciso ter experiência com animais?', 'Não. A equipe do abrigo orienta você antes de começar.'],
  ['Posso ajudar mais de um abrigo?', 'Sim, quantos quiser. O termo é aceito uma única vez.'],
  ['Tem algum custo?', 'Não. O voluntariado é gratuito, espontâneo e sem vínculo de emprego (Lei 9.608/1998). O deslocamento e a alimentação ficam por sua conta, mas alguns abrigos devolvem essas despesas com recibo.'],
  ['Quanto tempo preciso dedicar?', 'Você decide: uma hora por semana, um sábado por mês ou só um evento. Se não puder ir, avise com 24 horas de antecedência.'],
  ['Recebo uma declaração de horas?', hoursPdf
    ? 'Sim. Na sua página de voluntário você baixa um PDF com as datas e as horas registradas, pronto para o abrigo assinar.'
    : 'Suas horas ficam registradas na sua página de voluntário. Peça a declaração à equipe do abrigo.'],
  ['O que acontece com meus dados pessoais?', 'São tratados conforme a LGPD. A base legal é a execução do contrato de voluntariado (art. 7º, V). Você pode solicitar acesso, correção, portabilidade e eliminação a qualquer momento pelo e-mail dpo@viralata.org.'],
];

export default function VolunteerProgram() {
  const t = useSiteText();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-3xl space-y-8 px-4 py-6 pb-12 sm:px-6');
  const { user } = useAuth();
  const { data: rosters = [] } = useUserVolunteerRosters(user?.uid);
  const hoursPdf = useFeatureFlag(SHELTER_FEATURE_FLAG.VOLUNTEER_HOURS_PDF_V1);
  const isVolunteer = rosters.some((r) => r.status !== 'left');

  return (
    <div className={page} data-testid="volunteer-page">
      <Seo
        title="Seja voluntário"
        description="Ajude um abrigo de animais perto de você: passeios, transporte, eventos e cuidados, no dia que puder."
      />
      <header>
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">{t('voluntarios.titulo')}</h1>
        <p className="mt-1 text-muted-foreground">{t('voluntarios.frase')}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link to={isVolunteer ? '/perfil/voluntario' : '/voluntarios/seja'}>
              {isVolunteer ? 'Abrir minha agenda' : 'Quero ser voluntário'}
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline"><Link to="/organizacoes">Conhecer os abrigos</Link></Button>
        </div>
      </header>

      <section aria-labelledby="ways-title" className="space-y-3">
        <h2 id="ways-title" className="text-lg font-bold text-foreground">Jeitos de ajudar</h2>
        <WaysToHelp />
        <Link to="/lares-temporarios" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50">
          <Home className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-sm text-foreground"><strong>Prefere ajudar em casa?</strong> Seja lar temporário de um animal.</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      </section>

      <section aria-labelledby="steps-title" className="space-y-3">
        <h2 id="steps-title" className="text-lg font-bold text-foreground">Como começar</h2>
        <ol className="space-y-3">
          {STEPS.map(([title, text], index) => (
            <li key={title} className="flex gap-3">
              <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{index + 1}</span>
              <p className="text-sm text-muted-foreground"><strong className="block text-foreground">{title}</strong>{text}</p>
            </li>
          ))}
        </ol>
        <Link to="/voluntarios/termo" className="inline-block text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary">Ler o termo de voluntariado</Link>
      </section>

      <section aria-labelledby="faq-title" className="space-y-3">
        <h2 id="faq-title" className="text-lg font-bold text-foreground">Dúvidas comuns</h2>
        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {faq(hoursPdf).map(([question, answer]) => (
            <details key={question} className="group px-4">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold text-foreground">
                {question}
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-4 text-sm text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
