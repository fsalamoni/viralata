/**
 * @fileoverview Entrar na conta (`/login`).
 *
 * Uma decisão só na tela: continuar com o Google. No computador, um painel
 * ao lado resume o que a conta permite fazer; no celular fica só o cartão.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Heart, MessageCircle, PawPrint, Users } from 'lucide-react';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { isInAppBrowser } from '@/core/lib/inAppBrowser';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';
import { getReturnTo } from '@/core/lib/returnTo';
import BrandMark from '@/components/BrandMark';
import { usePreviewPage, useSiteText } from '@/core/lib/appearanceStore';

const BENEFICIOS = [
  { icon: Heart, title: 'Adotar', desc: 'Veja pets compatíveis com a sua casa e rotina e acompanhe cada pedido.' },
  { icon: MessageCircle, title: 'Conversar', desc: 'Fale direto com o abrigo ou com quem cuida do pet.' },
  { icon: Users, title: 'Ajudar', desc: 'Cadastre um pet, seja voluntário ou organize o seu abrigo.' },
];

function GoogleIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function Aviso({ tone = 'warning', children }) {
  const erro = tone === 'error';
  return (
    <div
      role={erro ? 'alert' : 'note'}
      className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-left text-sm ${
        erro ? 'border-destructive/30 bg-destructive/5 text-destructive' : 'border-highlight/50 bg-highlight/15 text-foreground'
      }`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export default function Login() {
  const t = useSiteText();
  const previewing = usePreviewPage();
  const {
    signInWithGoogle, isAuthenticated, isLoadingAuth, authError,
    isAuthAvailable, authUnavailableReason,
  } = useAuth();
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  // Com os lugares, `/` leva ao último lugar da pessoa.
  const from = getReturnTo(useLocation(), usePlacesEnabled() ? '/' : '/feed');

  useEffect(() => {
    // Cadastro que falta é cobrado pelo OnboardingGate (App.jsx).
    if (isAuthenticated && !previewing) navigate(from, { replace: true });
  }, [isAuthenticated, previewing, navigate, from]);

  const entrar = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // o motivo aparece na tela por authError
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl content-center gap-6 px-4 py-6 sm:px-6 lg:grid-cols-2 lg:items-stretch lg:py-10" data-testid="login-page">
      <Seo title="Entrar" description="Entre no Viralata para adotar, conversar com abrigos ou cadastrar um pet." />

      <section className="arena-panel-strong hidden flex-col justify-center gap-6 rounded-3xl p-10 lg:flex">
        <h2 className="text-3xl font-semibold leading-tight text-white">Uma conta para adotar, conversar e ajudar</h2>
        <ul className="space-y-5">
          {BENEFICIOS.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Icon className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold text-white">{title}</span>
                <span className="block text-sm leading-relaxed text-white/85">{desc}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="arena-section-card flex flex-col justify-center rounded-3xl p-6 text-center sm:p-10" data-testid="login-card">
        <BrandMark className="mx-auto h-14 w-14">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <PawPrint className="h-6 w-6" aria-hidden="true" />
          </span>
        </BrandMark>
        <h1 className="mt-4 text-2xl font-semibold text-foreground">{t('entrar.titulo')}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          {t('entrar.frase')}
        </p>

        {isInAppBrowser() && (
          <Aviso>
            Você abriu o Viralata dentro de outro aplicativo, e o Google não permite entrar por aqui.
            Toque no menu (⋯) e escolha “Abrir no navegador” para continuar.
          </Aviso>
        )}

        {isLoadingAuth ? (
          <Skeleton className="mt-6 h-12 w-full rounded-xl" />
        ) : (
          <Button
            onClick={entrar}
            disabled={busy || !isAuthAvailable}
            variant="outline"
            className="mt-6 h-12 w-full gap-2.5 text-base font-semibold"
            data-testid="google-login-btn"
          >
            <GoogleIcon className="h-5 w-5 shrink-0" />
            {busy ? 'Conectando…' : isAuthAvailable ? 'Continuar com Google' : 'Login indisponível'}
          </Button>
        )}

        {!isLoadingAuth && !isAuthAvailable && (
          <Aviso>{authUnavailableReason || 'O login está indisponível no momento.'}</Aviso>
        )}
        {authError && isAuthAvailable && (
          <Aviso tone="error">{authError.message || 'Não foi possível entrar. Tente de novo.'}</Aviso>
        )}

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          Ao continuar você aceita nossa{' '}
          <Link to="/politica-privacidade" className="font-medium text-foreground underline underline-offset-2">Política de Privacidade</Link>
          {' '}e os{' '}
          <Link to="/termos" className="font-medium text-foreground underline underline-offset-2">Termos de Uso</Link>.
        </p>
        <Link to="/" className="mx-auto mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Ver os pets sem entrar
        </Link>
      </section>
    </main>
  );
}
