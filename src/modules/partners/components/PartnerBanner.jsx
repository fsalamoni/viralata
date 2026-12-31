/** Banner de parceiro em uma página pública. Sem banner no ar, não ocupa espaço. */
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import { pickBanner } from '../domain/banner';
import { useActiveBanners } from '../hooks/usePartners';
import { trackBanner } from '../services/partnersService';

const memory = {
  get: (key) => { try { return sessionStorage.getItem(`partner-${key}`); } catch { return null; } },
  set: (key, value) => { try { sessionStorage.setItem(`partner-${key}`, value); } catch { /* sem armazenamento */ } },
};

export default function PartnerBanner({ position, className }) {
  const banners = useActiveBanners();
  const [banner, setBanner] = useState(null);
  const [closed, setClosed] = useState(() => memory.get(`closed-${position}`) === '1');
  const ref = useRef(null);

  useEffect(() => {
    const next = pickBanner(banners, position, memory.get(`last-${position}`));
    if (next) memory.set(`last-${position}`, next.id);
    setBanner(next);
  }, [banners, position]);

  // Só conta como vista quando metade do banner aparece na tela, uma vez por visita.
  useEffect(() => {
    if (!banner || closed || memory.get(`seen-${banner.id}`)) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      memory.set(`seen-${banner.id}`, '1');
      trackBanner(banner, 'view');
    }, { threshold: 0.5 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [banner, closed]);

  if (!banner || closed) return null;

  return (
    <aside ref={ref} aria-label="Publicidade" className={cn('relative overflow-hidden rounded-xl border border-border bg-card', className)}>
      <div className="flex items-center justify-between pl-3">
        <span className="text-xs text-muted-foreground">Publicidade</span>
        <button
          type="button" aria-label="Fechar publicidade" className="flex h-9 w-11 items-center justify-center text-muted-foreground hover:text-foreground"
          onClick={() => { memory.set(`closed-${position}`, '1'); setClosed(true); }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <a href={banner.linkUrl} target="_blank" rel="noopener noreferrer sponsored" onClick={() => trackBanner(banner, 'click')} className="block">
        <picture>
          {banner.imageUrlMobile && <source media="(max-width: 639px)" srcSet={banner.imageUrlMobile} />}
          <img
            src={banner.imageUrl} alt={banner.alt} loading="lazy"
            className={cn('w-full object-cover sm:aspect-[5/1]', banner.imageUrlMobile ? 'aspect-[3/1]' : 'aspect-[5/1]')}
          />
        </picture>
      </a>
    </aside>
  );
}
