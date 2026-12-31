/** Campanhas de doação e comprovantes: o que cada situação quer dizer na tela. */
import { formatDay } from '@/modules/shelter/domain/operational/routines';
import { CAMPAIGN_STATUS, RECEIPT_STATUS } from './constants.js';

export const isEnded = (campaign) => campaign?.status === CAMPAIGN_STATUS.CONCLUDED;

/** Abertas primeiro; dentro de cada grupo, a ordem recebida (mais novas antes). */
export const sortCampaigns = (campaigns) => [...campaigns].sort((a, b) => isEnded(a) - isEnded(b));

export function campaignWhen(campaign, today) {
  if (isEnded(campaign)) return 'Encerrada';
  if (!campaign.deadline) return '';
  return `${campaign.deadline < today ? 'O prazo terminou em' : 'Até'} ${formatDay(campaign.deadline)}`;
}

export function campaignPercent({ raised, goal }) {
  return Number(goal) > 0 ? Math.round((Number(raised || 0) / goal) * 100) : 0;
}

/** "Visualizado" (`reviewed`) é de uma versão antiga: ninguém decidiu nada ainda. */
export const isReceiptWaiting = ({ status }) => status !== RECEIPT_STATUS.CONFIRMED && status !== RECEIPT_STATUS.REJECTED;
