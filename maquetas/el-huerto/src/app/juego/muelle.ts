/* Springs, easings and other small numbers. */
export interface Muelle {
  x: number;
  v: number;
  meta: number;
  k: number;
  d: number;
}
export const muelle = (x = 0, k = 180, d = 16): Muelle => ({ x, v: 0, meta: x, k, d });
export function avanzar(m: Muelle, dt: number): boolean {
  const h = Math.min(dt, 0.034) / 3;
  for (let i = 0; i < 3; i++) {
    m.v += ((m.meta - m.x) * m.k - m.v * m.d) * h;
    m.x += m.v * h;
  }
  if (Math.abs(m.x - m.meta) < 0.003 && Math.abs(m.v) < 0.03) {
    m.x = m.meta;
    m.v = 0;
    return false;
  }
  return true;
}

export const limitar = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));
export const mezclar = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Where `u` is between `a` and `b`, from 0 to 1. */
export const tramo = (u: number, a: number, b: number): number => limitar((u - a) / (b - a), 0, 1);
export const suave = (t: number): number => t * t * (3 - 2 * t);
/** Arrives, goes past and comes back. */
export const rebote = (t: number): number =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6.2 * t) * Math.cos(9.4 * t);
/** Pulling costs more and more, and it never stops short. */
export const elastico = (d: number, tope: number): number => (tope * d) / (tope + Math.abs(d));

/** Always the same number for the same seed. */
export function azar(semilla: number): number {
  const x = Math.sin(semilla * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const sinMovimiento = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
