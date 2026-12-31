/** Meus acessos › Comunidade: escolher uma das suas, entrar com código ou criar. */
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ChevronRight, Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useJoinCommunityByCode, useMyCommunities } from '@/modules/communities/hooks/useCommunities';
import { useEnterCommunity } from '@/modules/communities/hooks/useEnterCommunity';
import { Field, QueryState, run } from '@/modules/shelter/components/operations/shared';

export default function CommunityEntry() {
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF);
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-xl space-y-6 px-4 py-6 pb-12');
  const navigate = useNavigate();
  const enter = useEnterCommunity();
  const mine = useMyCommunities({ enabled });
  const join = useJoinCommunityByCode();
  const [code, setCode] = useState('');

  if (!enabled) return <Navigate to="/comunidade" replace />;

  const open = async (communityId) => {
    await enter(communityId).catch(() => {});
    navigate(`/comunidade/${communityId}`, { replace: true });
  };
  const submit = async (e) => {
    e.preventDefault();
    const community = await run(join, code.trim());
    if (community) open(community.id);
  };

  return (
    <div className={page} data-testid="community-entry">
      <header>
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">Entrar na comunidade</h1>
        <p className="mt-1 text-sm text-muted-foreground">Escolha uma das suas, use um código de convite ou crie a sua.</p>
      </header>

      <QueryState queries={[mine]} what="as suas comunidades">
        {() => mine.data.length > 0 && (
          <ul className="space-y-2" aria-label="Suas comunidades">
            {mine.data.map((community) => (
              <li key={community.id}>
                <button
                  type="button" onClick={() => open(community.id)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50"
                >
                  {community.cover_url
                    ? <img src={community.cover_url} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                    : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-5 w-5" aria-hidden="true" /></span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-foreground">{community.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[[community.city, community.state].filter(Boolean).join(' / '), community.my_role === 'admin' && 'Você administra'].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>

      <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-4">
        <Field id="community-code" label="Tenho um código de convite">
          <div className="flex gap-2">
            <Input id="community-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: COM-ABC123" autoComplete="off" autoCapitalize="characters" />
            <Button type="submit" disabled={join.isPending}>{join.isPending ? 'Entrando…' : 'Entrar'}</Button>
          </div>
        </Field>
      </form>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild variant="outline"><Link to="/comunidade/criar" state={{ from: 'v4-persona' }}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Criar comunidade</Link></Button>
        <Button asChild variant="ghost"><Link to="/comunidade">Procurar uma comunidade</Link></Button>
      </div>
    </div>
  );
}
