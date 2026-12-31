import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  disablePush, enablePush, isPushConfigured, isPushOn, isPushSupported,
} from '../services/fcmService';

const HELP = {
  ready: 'Mudanças nos seus pedidos de adoção e pedidos novos no abrigo, mesmo com o app fechado.',
  unsupported: 'Este navegador não recebe avisos. No iPhone, adicione o Viralata à tela de início e abra por lá.',
  denied: 'Os avisos estão bloqueados. Libere as notificações do Viralata nas configurações do navegador.',
};

/** Liga e desliga os avisos neste aparelho. `invite`: só aparece para quem ainda pode ligar. */
export function PushToggle({ uid, invite = false }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_FCM_V1);
  const { toast } = useToast();
  const [startedOn] = useState(() => isPushOn(uid));
  const [on, setOn] = useState(startedOn);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(() => {
    if (!isPushSupported()) return 'unsupported';
    return Notification.permission === 'denied' ? 'denied' : 'ready';
  });

  if (!enabled || !isPushConfigured() || !uid) return null;
  if (invite && (status !== 'ready' || startedOn)) return null;

  const change = async (next) => {
    setBusy(true);
    try {
      if (next) {
        const result = await enablePush(uid);
        if (result === 'on') toast.success('Avisos ligados neste aparelho');
        else setStatus(result);
        setOn(result === 'on');
      } else {
        await disablePush(uid);
        setOn(false);
        toast.success('Avisos desligados neste aparelho');
      }
    } catch {
      toast.error('Não foi possível mudar os avisos. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4" data-testid="push-toggle">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <BellRing className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">Avisos neste aparelho</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{HELP[status]}</p>
      </div>
      <Switch
        checked={on}
        onCheckedChange={change}
        disabled={busy || (status !== 'ready' && !on)}
        aria-label="Avisos neste aparelho"
      />
    </div>
  );
}
