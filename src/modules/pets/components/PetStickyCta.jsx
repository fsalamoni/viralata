/**
 * @fileoverview PetStickyCta — CTA fixo no bottom em mobile (V3).
 *
 * TASK-V3-PET-DETAIL-15: bottom CTA sticky em mobile quando há ação
 * disponível (curtir / adotar / conversar). Não renderiza se já
 * logado + ação disponível já está inline.
 *
 * Tokens: `bg-card`, `border-border`, `bg-primary`. Sem cores hard-coded.
 *
 * @see docs/REGENCY_PET_DETAIL_V3.md §"Sticky CTA"
 */
import { Button } from '@/components/ui/button';
import { cn } from '@/core/lib/utils';

export function PetStickyCta({
  primaryAction, // { label, onClick, icon, disabled, ariaBusy }
  secondaryAction, // { label, onClick, icon, ... } (opcional)
  className,
}) {
  if (!primaryAction && !secondaryAction) return null;

  return (
    <div
      className={cn(
        'fixed inset-x-0 bottom-[var(--bottom-tab-bar-height,0px)] z-30 border-t border-border bg-card/95 px-4 py-2 backdrop-blur-xl sm:hidden',
        className,
      )}
      role="region"
      aria-label="Ações do pet"
      data-testid="pet-sticky-cta"
    >
      <div className="flex items-center gap-2">
        {secondaryAction && (
          <Button
            variant="outline"
            onClick={secondaryAction.onClick}
            disabled={secondaryAction.disabled}
            aria-busy={secondaryAction.ariaBusy}
            aria-label={secondaryAction.ariaLabel || secondaryAction.label}
            className="h-11 w-11 shrink-0 p-0"
          >
            {secondaryAction.icon && <secondaryAction.icon className="h-5 w-5" />}
          </Button>
        )}
        {primaryAction && (
          <Button
            onClick={primaryAction.onClick}
            disabled={primaryAction.disabled}
            aria-busy={primaryAction.ariaBusy}
            aria-label={primaryAction.ariaLabel || primaryAction.label}
            className="h-11 flex-1 gap-2 text-[15px]"
          >
            {primaryAction.icon && <primaryAction.icon className="h-[19px] w-[19px]" />}
            {primaryAction.label}
          </Button>
        )}
      </div>
    </div>
  );
}
