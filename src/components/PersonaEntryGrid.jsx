/**
 * @fileoverview PersonaEntryGrid: portas de entrada da página inicial.
 *
 * Quem chega escolhe direto o que quer fazer (cuidar de um abrigo, de uma
 * comunidade, ser voluntário, doar um pet), sem precisar entrar como adotante
 * primeiro (D-PERSONA-LANDING-ENTRIES). Adotar não aparece aqui porque já é o
 * botão principal da página. Quem tem conta aberta não vê esta grade: a página
 * inicial leva direto à tela do acesso, inclusive o admin master.
 *
 * @see docs/AI_GUIDE/13-DECISIONS.md §16
 */
import { Link } from 'react-router-dom';
import { Users, Home, HeartHandshake, PawPrint, ArrowRight } from 'lucide-react';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAdoption } from '@/core/hooks/useAdoption';
import { PERSONA_TYPE, PERSONA_TAGLINE } from '@/core/domain/personas';
import { useSiteText } from '@/core/lib/appearanceStore';

const ENTRIES = [
  { type: PERSONA_TYPE.SHELTER_STAFF, icon: Home, to: '/entrar/abrigo', title: 'Cuidar de um abrigo' },
  { type: PERSONA_TYPE.VOLUNTEER, icon: HeartHandshake, to: '/voluntarios/seja', title: 'Ser voluntário' },
  { type: PERSONA_TYPE.DONOR, icon: PawPrint, to: '/meus-pets', title: 'Doar um pet' },
  { type: PERSONA_TYPE.COMMUNITY_STAFF, icon: Users, to: '/entrar/comunidade', title: 'Criar uma comunidade' },
];

export default function PersonaEntryGrid() {
  const t = useSiteText();
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_ENABLED);
  const { optional } = useAdoption();
  if (!enabled) return null;

  return (
    <section className="space-y-4" data-testid="persona-entry-grid">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">{t('home.funcoes')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {optional
            ? 'Não precisa adotar para participar. Comece por uma função e some outras depois, na mesma conta.'
            : 'Escolha por onde começar. Dá para somar outros acessos depois.'}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ENTRIES.map(({ type, icon: Icon, to, title }) => (
          <Link
            key={type}
            to={to}
            className="arena-panel group flex items-center gap-4 rounded-2xl p-5 transition hover:border-primary/50 lg:flex-col lg:items-start"
            data-testid={`persona-entry-${type}`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block font-bold text-foreground">{title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{PERSONA_TAGLINE[type]}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
