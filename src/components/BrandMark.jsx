/** A logo enviada pela administração; sem ela, o símbolo padrão (`children`). */
import { useAppearance } from '@/core/lib/appearanceStore';
import { cn } from '@/core/lib/utils';

export default function BrandMark({ className, children }) {
  const { logo } = useAppearance().appearance.images;
  return logo ? <img src={logo} alt="" className={cn('shrink-0 rounded-2xl object-cover', className)} /> : children;
}
