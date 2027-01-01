/** Três passos na primeira visita a uma função (flag `role_guides_v1`). Dispensados, ficam na Ajuda. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { guideOf } from '@/core/domain/guides';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';

const seen = (key) => { try { return Boolean(window.localStorage.getItem(key)); } catch { return false; } };

/** @param {{ id: string, className?: string }} props `id`: a função em `core/domain/guides.js` */
export default function RoleIntro({ id, className = '' }) {
  const on = useFeatureFlag(FEATURE_FLAG.ROLE_GUIDES_V1);
  const help = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const { user } = useAuth();
  const key = `viralata:intro:${user?.uid}:${id}`;
  const [closed, setClosed] = useState(false);
  if (!on || !user || closed || seen(key)) return null;
  const { label, about, steps } = guideOf(id);

  function dismiss() {
    try { window.localStorage.setItem(key, '1'); } catch { /* sem armazenamento, volta na próxima visita */ }
    setClosed(true);
  }

  return (
    <section aria-label={`Primeiros passos: ${label}`} className={`space-y-3 rounded-2xl border border-border bg-card p-4 ${className}`} data-testid="role-intro">
      <div>
        <h2 className="font-bold text-foreground">Como funciona</h2>
        <p className="text-sm text-muted-foreground">{about}</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 text-sm">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary" aria-hidden="true">{i + 1}</span>
            <span className="min-w-0"><strong className="block text-foreground">{step.title}</strong><span className="text-muted-foreground">{step.text}</span></span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={dismiss}>Entendi</Button>
        {help && <Button asChild size="sm" variant="ghost"><Link to={`/ajuda?funcao=${id}`}>Ver na Ajuda</Link></Button>}
      </div>
    </section>
  );
}
