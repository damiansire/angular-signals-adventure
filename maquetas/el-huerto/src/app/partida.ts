/* What was played, kept in the computer that serves the page: how many are pulled out, and if the moon is found alone. */
import type { Anotar } from './juego/juego';

export function crearAnotador(juego: string): Anotar {
  const partida = Date.now().toString(36),
    empezo = performance.now();
  let cola: Record<string, unknown>[] = [],
    luego = 0;
  const mandar = (): void => {
    clearTimeout(luego);
    luego = 0;
    if (!cola.length) return;
    navigator.sendBeacon?.(
      '/partida',
      JSON.stringify({
        partida,
        juego,
        ancho: innerWidth,
        alto: innerHeight,
        dedo: matchMedia('(pointer: coarse)').matches,
        hechos: cola,
      }),
    );
    cola = [];
  };
  addEventListener('pagehide', mandar);
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'hidden' && mandar(),
  );
  return (que, datos = {}) => {
    cola.push({ s: +((performance.now() - empezo) / 1000).toFixed(1), que, ...datos });
    luego ||= window.setTimeout(mandar, 2500);
  };
}
