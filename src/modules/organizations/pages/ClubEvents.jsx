import React from 'react';
import { Link, useParams } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import ClubEventsTab from '@/modules/organizations/components/ClubEventsTab';

/** Eventos da equipe do abrigo. Flag SHELTER_EVENTS_V1. */
export default function ClubEvents() {
  const { orgId: clubId } = useParams();
  const enabled = useFeatureFlag(FEATURE_FLAG.SHELTER_EVENTS_V1);
  const { data: club } = useClub(clubId);
  const pageClass = useArenaPageClasses('arena-page mx-auto max-w-3xl space-y-6 px-5 py-6 pb-12');
  if (!enabled) return <FlagOff to={`/organizacoes/${clubId}`} />;

  return (
    <div className={pageClass}>
      <Button asChild variant="ghost" size="sm">
        <Link to={`/organizacoes/${clubId}`}><ArrowLeft className="mr-1.5 h-4 w-4" /> {club?.name || 'Abrigo'}</Link>
      </Button>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-foreground">
        <CalendarDays className="h-6 w-6 text-primary" /> Eventos da equipe
      </h1>
      <ClubEventsTab clubId={clubId} />
    </div>
  );
}
