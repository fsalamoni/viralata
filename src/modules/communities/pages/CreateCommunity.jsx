/** Criar uma comunidade. */
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Seo from '@/components/Seo';
import CreationClosed from '@/components/CreationClosed';
import { Button } from '@/components/ui/button';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { useEnterGroup } from '@/core/hooks/useEnterGroup';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { run } from '@/modules/shelter/components/operations/shared';
import CommunityForm from '../components/CommunityForm';
import { useCreateCommunity } from '../hooks/useCommunities';
import { useRoles } from '@/core/hooks/useRoles';
import { useSiteText } from '@/core/lib/appearanceStore';

function CreateCommunityForm() {
  const t = useSiteText();
  const navigate = useNavigate();
  const { state } = useLocation();
  const create = useCreateCommunity();
  const enter = useEnterGroup(PERSONA_TYPE.COMMUNITY_STAFF);
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-2xl space-y-6 px-4 py-6 pb-12');

  const submit = async (data) => {
    const id = await run(create, data, 'Comunidade criada.');
    if (!id) return;
    // Quem veio da tela de acessos já entra no acesso da comunidade nova.
    if (state?.from === 'v4-persona') await enter(id).catch(() => {});
    navigate(`/comunidade/${id}`, { replace: true });
  };

  return (
    <div className={page}>
      <Seo title="Criar comunidade" />
      <header>
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link to="/comunidade"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Todas as comunidades</Link>
        </Button>
        <h1 className="mt-1 text-2xl font-extrabold text-foreground sm:text-3xl">{t('comunidades.criar')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('comunidades.criar_frase')}</p>
      </header>
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <CommunityForm saving={create.isPending} submitLabel="Criar comunidade" onSubmit={submit} />
      </section>
    </div>
  );
}

export default function CreateCommunity() {
  return useRoles().canCreate.communities ? <CreateCommunityForm /> : <CreationClosed what="comunidades" backTo="/comunidade" />;
}
