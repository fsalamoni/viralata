/**
 * @fileoverview Publica a altura da barra inferior em `--bottom-tab-bar-height`.
 *
 * Devolve a ref da barra. É uma ref de estado, e não `useRef`, porque a barra
 * só aparece depois que a conta carrega: medir uma vez, na montagem, deixava a
 * variável vazia e a barra cobria os botões fixos das páginas.
 */
import { useEffect, useState } from 'react';

const HEIGHT_VAR = '--bottom-tab-bar-height';

export function useBottomBarHeightVar() {
  const [bar, setBar] = useState(null);
  useEffect(() => {
    if (!bar) return undefined;
    const root = document.documentElement;
    const measure = () => root.style.setProperty(HEIGHT_VAR, `${bar.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty(HEIGHT_VAR);
    };
  }, [bar]);
  return setBar;
}
