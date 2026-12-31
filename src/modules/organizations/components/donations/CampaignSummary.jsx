/** Nome, prazo e quanto falta: a parte da campanha que o público e a equipe veem igual. */
import { Badge } from '@/components/ui/badge';
import { todayISO } from '@/core/utils/time';
import { formatBRL } from '@/modules/shelter/domain/store/products';
import { campaignPercent, campaignWhen, isEnded } from '../../domain/donations';

const brl = (reais) => formatBRL(Math.round(Number(reais || 0) * 100));

export default function CampaignSummary({ campaign, action }) {
  const percent = campaignPercent(campaign);
  const when = campaignWhen(campaign, todayISO());
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-foreground">{campaign.title}</h3>
          {isEnded(campaign)
            ? <Badge variant="secondary" className="mt-1">{when}</Badge>
            : when && <p className="text-sm text-muted-foreground">{when}</p>}
        </div>
        {action}
      </div>
      {campaign.description && <p className="whitespace-pre-wrap text-sm text-foreground">{campaign.description}</p>}
      <div>
        <div
          role="progressbar" aria-label={`Arrecadado para ${campaign.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent, 100)}
          className="h-2 overflow-hidden rounded-full bg-secondary"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(percent, 100)}%` }} />
        </div>
        <p className="mt-2 text-sm text-foreground">
          <strong>{brl(campaign.raised)}</strong> de {brl(campaign.goal)} <span className="text-muted-foreground">({percent}%)</span>
        </p>
      </div>
    </>
  );
}
