/**
 * @fileoverview PublicFosterPrograms: /lares-temporarios. Explica como
 * funciona o lar temporário e leva à inscrição.
 */
import { Link } from 'react-router-dom';
import { Bell, ClipboardList, HeartHandshake, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Seo } from '@/components/Seo';
import PageHero from '@/components/PageHero';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';

const STEPS = [
  { icon: ClipboardList, title: 'Inscreva-se', text: 'Leia o termo, conte sobre sua casa e escolha o abrigo que você quer ajudar.' },
  { icon: Bell, title: 'Receba uma proposta', text: 'O abrigo escolhe um pet e as datas. Você recebe um aviso e responde se pode.' },
  { icon: HeartHandshake, title: 'Cuide até a adoção', text: 'Você assina o termo e recebe o pet. Combine com o abrigo a ração, o veterinário e a volta.' },
];

export default function PublicFosterPrograms() {
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-4xl space-y-6 px-5 py-6 pb-12');
  return (
    <div className={wrapperClass}>
      <Seo title="Lar temporário" description="Acolha um pet por um tempo, até ele encontrar uma família." />
      <PageHero
        title="Seja lar temporário"
        subtitle="Acolha um pet por um tempo, até ele encontrar uma família."
        icon={Home}
        kicker="Voluntariado"
      />
      <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="arena-section-card">
            <div className="arena-section-card-body space-y-2 p-5">
              <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
              <h2 className="font-semibold text-foreground">{i + 1}. {title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg"><Link to="/voluntarios/seja?lar=1">Quero ser lar temporário</Link></Button>
        <Button asChild size="lg" variant="outline"><Link to="/perfil#lares-temporarios">Ver minhas propostas</Link></Button>
      </div>
    </div>
  );
}
