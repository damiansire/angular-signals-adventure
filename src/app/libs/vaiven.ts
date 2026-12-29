/**
 * The life of what is always on screen (a ship that floats, a flame, a blink), run by the compositor.
 * A GSAP tween that repeats for ever, or a `requestAnimationFrame`, keeps the whole page awake: every
 * frame goes through style, paint and layers, also while the person only reads. An animation of
 * `transform` does not, not even on the children of an SVG.
 *
 * Two things to mind. It replaces the `transform` attribute of its element, which is the one GSAP
 * writes: a rhythm and a reaction, or two rhythms, go on nested `<g>`. And neither the pause of the
 * background nor `animation-play-state` reaches it: whoever starts it, stops it.
 */

import { azar } from './azar';

/**
 * GSAP's eases as CSS curves, so what leaves GSAP keeps its look. A cubic is a Bézier curve: those are
 * exact, and the sine is never more than 0.0003 apart.
 */
export const COMO_GSAP = {
  'sine.inOut': 'cubic-bezier(0.3642, 0, 0.6358, 1)',
  'power1.in': 'cubic-bezier(0.3333, 0, 0.6667, 0.3333)',
  'power1.out': 'cubic-bezier(0.3333, 0.6667, 0.6667, 1)',
  'power2.in': 'cubic-bezier(0.3333, 0, 0.6667, 0)',
  'power2.out': 'cubic-bezier(0.3333, 1, 0.6667, 1)',
  'back.out(2.5)': 'cubic-bezier(0.3333, 1.8333, 0.6667, 1)',
} as const;

/** There and back without end, each way in `duration`. */
const idaYVuelta = (duration: number, delay = 0): KeyframeAnimationOptions => ({
  duration,
  delay,
  direction: 'alternate',
  iterations: Infinity,
  easing: COMO_GSAP['sine.inOut'],
});

/** From where it is drawn to `hasta` and back, without end. Each way takes `ms`. */
export function vaiven(e: Element, hasta: string, ms: number): Animation {
  return e.animate({ transform: ['none', hasta] }, idaYVuelta(ms));
}

/** Its opacity goes from `de` to `a` and back, without end, once `espera` is over. */
export function titilar(e: Element, de: number, a: number, ms: number, espera = 0): Animation {
  return e.animate({ opacity: [de, a] }, idaYVuelta(ms, espera));
}

const CERRAR_MS = 60;

/** Waits between two blinks, from 1.6 to 5 s: always the same for a seed, and never regular. */
export function esperasDeParpadeo(semilla: number): number[] {
  return Array.from({ length: 12 }, (_, k) => 1600 + azar(semilla + k) * 3400);
}

/**
 * Blinks after each of those waits (in ms), and starts over. All in one animation: waiting with a tween
 * keeps GSAP's clock running, and a new animation for each blink wakes the page some six frames.
 */
export function parpadeo(parpado: Element, esperas: readonly number[]): Animation {
  const duration = esperas.reduce((suma, ms) => suma + ms + 2 * CERRAR_MS, 0);
  let t = 0;
  const cuadros = esperas.flatMap((ms) => {
    const cierra = t + ms;
    t = cierra + 2 * CERRAR_MS;
    return [
      { transform: 'none', offset: cierra / duration, easing: COMO_GSAP['power1.in'] },
      {
        transform: 'scaleY(0.08)',
        offset: (cierra + CERRAR_MS) / duration,
        easing: COMO_GSAP['power1.out'],
      },
      // The sum of the waits, divided, may go a hair past 1, and that is an error.
      { transform: 'none', offset: Math.min(1, t / duration) },
    ];
  });
  return parpado.animate([{ transform: 'none' }, ...cuadros], { duration, iterations: Infinity });
}

/** Everything `g` has goes into a new `<g>` inside it, and that one moves on its own. */
export function envolver(g: SVGGElement): SVGGElement {
  const dentro = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  dentro.append(...g.childNodes);
  g.append(dentro);
  return dentro;
}
