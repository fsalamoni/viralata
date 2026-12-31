/**
 * Uma linha do menu do painel do abrigo. São links de verdade: o botão voltar
 * do navegador volta à aba anterior. Se não couber, a linha rola de lado e o
 * item aberto fica sempre à vista.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/core/lib/utils';

const STYLE = {
  primary: { on: 'bg-primary text-primary-foreground', off: 'text-foreground hover:bg-muted' },
  secondary: { on: 'bg-foreground text-background', off: 'text-muted-foreground hover:bg-muted hover:text-foreground' },
  plain: { on: 'bg-primary/10 text-primary', off: 'text-muted-foreground hover:text-foreground' },
};

export default function AdminNav({ label, items, activeKey, tone = 'primary' }) {
  const row = useRef(null);
  useEffect(() => {
    const active = row.current?.querySelector('[aria-current]');
    if (active) row.current.scrollLeft = active.offsetLeft - (row.current.clientWidth - active.offsetWidth) / 2;
  }, [activeKey]);

  return (
    <nav aria-label={label}>
      <ul ref={row} className="scrollbar-none relative -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {items.map(({ key, to, label: text, icon: Icon }) => (
          <li key={key} className="shrink-0">
            <Link
              to={`?tab=${to}`}
              aria-current={key === activeKey ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors sm:min-h-[2.25rem] sm:px-3',
                key === activeKey ? STYLE[tone].on : STYLE[tone].off,
              )}
            >
              {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
