/**
 * @fileoverview Página de documento legal (`/legal/:slug`).
 *
 * O texto vem de `src/modules/shelter/domain/legal` e só é baixado quando a
 * página abre.
 *
 * @see docs/REGENCY_LEGAL_V3.md
 */
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Scale, ChevronRight } from 'lucide-react';
import { LegalLayoutV3 } from '@/components/legal/LegalLayoutV3';
import PageNotFound from '@/pages/PageNotFound';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { getLegalPageBySlug } from '@/modules/shelter/domain/legal';

// Todo documento citado ou aceito em alguma tela precisa abrir aqui.
const TEXT_BY_SLUG = {
  'termos-de-uso': () => import('@/modules/shelter/domain/legal/texts/termosDeUso.v2').then((m) => m.TERMS_OF_USE_TEXT),
  'politica-de-privacidade': () => import('@/modules/shelter/domain/legal/texts/politicaDePrivacidade.v2').then((m) => m.PRIVACY_POLICY_TEXT),
  'avisos-legais': () => import('@/modules/shelter/domain/legal/texts/avisosLegais.v2').then((m) => m.LEGAL_NOTICES_TEXT),
  'codigo-de-conduta': () => import('@/modules/shelter/domain/legal/texts/codigoDeConduta.v2').then((m) => m.CODE_OF_CONDUCT_TEXT),
  'cookies': () => import('@/modules/shelter/domain/legal/texts/cookies.v2').then((m) => m.COOKIE_POLICY_TEXT),
  'legislacao-animal': () => import('@/modules/shelter/domain/legal/texts/legislacaoAnimal.v2').then((m) => m.ANIMAL_LEGISLATION_TEXT),
  'termo-de-adocao': () => import('@/modules/shelter/domain/legal/texts/adoptionTerms.v1').then((m) => m.ADOPTION_TERMS_TEXT_V1),
  'politica-de-doacoes': () => import('@/modules/shelter/domain/legal/donationTerms').then((m) => m.DONATION_TERMS_TEXT),
  'termo-voluntariado': () => import('@/modules/shelter/domain/legal/texts/volunteerTerms.v2').then((m) => m.VOLUNTEER_TERMS_TEXT_V2),
  'termo-lar-temporario': () => import('@/modules/shelter/domain/legal/fosterTerms').then((m) => m.FOSTER_TERMS_TEXT),
  'termo-adesao-abrigos': () => import('@/modules/shelter/domain/legal/texts/shelterOnboardingTerms.v1').then((m) => m.SHELTER_ONBOARDING_TERMS_TEXT_V1),
};

const RELATED = {
  'cookies': [
    { to: '/termos', label: 'Termos de Uso' },
    { to: '/politica-privacidade', label: 'Política de Privacidade' },
  ],
  'politica-de-privacidade': [
    { to: '/termos', label: 'Termos de Uso' },
    { to: '/legal/cookies', label: 'Política de Cookies' },
  ],
  'termos-de-uso': [
    { to: '/politica-privacidade', label: 'Política de Privacidade' },
    { to: '/legislacao', label: 'Legislação Animal' },
  ],
  'codigo-de-conduta': [
    { to: '/termos', label: 'Termos de Uso' },
    { to: '/legislacao', label: 'Legislação Animal' },
  ],
  'legislacao-animal': [
    { to: '/termos', label: 'Termos de Uso' },
  ],
  'avisos-legais': [
    { to: '/termos', label: 'Termos de Uso' },
    { to: '/politica-privacidade', label: 'Política de Privacidade' },
  ],
};

export default function LegalPageViewerV3() {
  const { slug } = useParams();
  const page = getLegalPageBySlug(slug);
  const [text, setText] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setText(null);
    Promise.resolve(TEXT_BY_SLUG[slug]?.())
      .catch(() => null)
      .then((content) => {
        if (cancelled) return;
        // Alguns textos separam as partes com linhas de "═", que estouram a tela do celular.
        setText(content?.replace(/^[═─]{5,}\s*$/gm, '\n---\n') || null);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [slug]);

  if (!page || !TEXT_BY_SLUG[slug]) return <PageNotFound />;

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-4 h-32 w-full" />
        <Skeleton className="mt-2 h-32 w-full" />
      </div>
    );
  }

  const { title, description } = page;

  return (
    <LegalLayoutV3
      title={title}
      description={description}
      markdown={text}
      fallback={
        !text && (
          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center">
            <Scale className="mx-auto h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
            <p className="mt-3 text-[14px] font-bold text-foreground">
              Conteúdo em construção
            </p>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              O texto integral desta página está sendo preparado pela equipe jurídica.
              Enquanto isso, consulte os documentos relacionados.
            </p>
            {RELATED[slug]?.length > 0 && (
              <div className="mt-4 flex flex-col gap-2">
                {RELATED[slug].map((l) => (
                  <Button
                    key={l.to}
                    asChild
                    variant="outline"
                    size="sm"
                    className="w-full"
                  >
                    <Link to={l.to}>
                      <Scale className="h-3.5 w-3.5" />
                      {l.label}
                      <ChevronRight className="ml-auto h-3.5 w-3.5" />
                    </Link>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )
      }
      version="2.0.0"
      author="Equipe jurídica Viralata"
      effectiveAt={new Date('2026-07-10')}
      source="Viralata · Equipe jurídica"
      relatedLinks={RELATED[slug] || []}
      breadcrumbItems={[
        { label: 'Início', to: '/' },
        { label: 'Documentos legais', to: '/termos' },
        { label: title, current: true },
      ]}
    />
  );
}
