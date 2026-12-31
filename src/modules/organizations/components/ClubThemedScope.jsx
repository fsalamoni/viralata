/** Página com as cores do abrigo: `ClubDetail` e o painel. */
import { useMemo } from 'react';
import { cn } from '@/core/lib/utils';
import { buildClubThemeStyle } from '../domain/clubTheme';

export default function ClubThemedScope({ club, className, children, ...rest }) {
  const theme = club?.theme;
  const style = useMemo(() => buildClubThemeStyle(theme), [theme]);
  return <div className={cn('club-theme', className)} style={style} {...rest}>{children}</div>;
}
