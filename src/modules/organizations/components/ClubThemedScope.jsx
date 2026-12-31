/** Página com as cores do abrigo: `ClubDetail` e o painel. O fundo ocupa a largura toda; o resto fica na caixa de dentro. */
import { useMemo } from 'react';
import { buildClubThemeStyle } from '../domain/clubTheme';

export default function ClubThemedScope({ club, ...rest }) {
  const theme = club?.theme;
  const style = useMemo(() => buildClubThemeStyle(theme), [theme]);
  return <div className="club-theme min-h-screen bg-background" style={style}><div {...rest} /></div>;
}
