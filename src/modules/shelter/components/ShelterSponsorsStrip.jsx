/** Parceiros na página pública do abrigo (flag SHELTER_SPONSORS_V1). */
import { Handshake } from 'lucide-react';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '../domain/constants';
import { sponsorState } from '../domain/finance/sponsors';
import { todayISO } from '../domain/operational/routines';
import { usePublicSponsors } from '../hooks/useShelterSponsors';

export default function ShelterSponsorsStrip({ clubId }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_SPONSORS_V1);
  const { data = [] } = usePublicSponsors(enabled ? clubId : null);
  const today = todayISO();
  const visible = data.filter((s) => sponsorState(s, today) !== 'expired').sort((a, b) => a.name.localeCompare(b.name));
  if (!enabled || !visible.length) return null;
  return (
    <section className="pt-2 sm:pt-3">
      <h2 className="mb-3 text-lg font-bold text-foreground sm:text-xl">Quem apoia este abrigo</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((s) => <li key={s.id}><SponsorTile sponsor={s} /></li>)}
      </ul>
    </section>
  );
}

function SponsorTile({ sponsor: s }) {
  const className = 'flex h-full flex-col items-center gap-2 rounded-2xl border border-border bg-card p-4 text-center text-sm font-medium text-foreground';
  const content = (
    <>
      {s.logo_url
        ? <img src={s.logo_url} alt="" className="h-16 w-full object-contain" loading="lazy" decoding="async" />
        : <span className="flex h-16 items-center text-primary"><Handshake className="h-7 w-7" aria-hidden /></span>}
      <span className="w-full break-words">{s.name}</span>
    </>
  );
  // O endereço vem do banco: só https vira link.
  return /^https:\/\//i.test(s.site_url)
    ? <a href={s.site_url} target="_blank" rel="noopener noreferrer nofollow" className={`${className} transition-colors hover:border-primary/40`}>{content}</a>
    : <div className={className}>{content}</div>;
}
