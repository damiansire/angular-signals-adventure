/* What is round an island: the sky, that turns with the camera, and the moon, that goes round it. */
import type { Ctx } from '../juego';
import { azar, limitar, mezclar, suave, tramo } from '../muelle';
import type { Punto } from '../soga';

export interface Arco {
  readonly cx: number;
  readonly medio: number;
  readonly base: number;
  readonly alto: number;
}
export interface Astro {
  readonly arco: Arco;
  /** How far it is on the near half, and where that is. */
  readonly luna: number;
  readonly cerca: Punto;
  readonly asomo: number;
  readonly regreso: number;
  /** How dark it is. */
  readonly n: number;
  readonly agarrada: boolean;
}

/** What the finger follows is the near half of its orbit. */
export const orbitaPara = (W: number, H: number): Arco => ({
  cx: W / 2,
  medio: Math.min(W - 60, 720) / 2,
  base: H - 158,
  alto: -66,
});

function detras({ regreso, asomo }: Astro): number | null {
  if (regreso > 0) return suave(regreso);
  return asomo < 1 ? mezclar(0.45, 1, suave(asomo)) : null;
}
export function lugarEnLaOrbita(a: Astro): Punto {
  const v = detras(a),
    { cx, medio, base, alto } = a.arco;
  return v === null
    ? a.cerca
    : { x: cx + medio * Math.cos(Math.PI * v), y: base + alto * Math.sin(Math.PI * v) };
}
const tinta = (n: number, alfa: number): string =>
  'rgba(' +
  [0, 1, 2].map((i) => Math.round(mezclar(70, [214, 218, 236][i]!, n))).join() +
  ',' +
  alfa +
  ')';

function orbita(
  ctx: Ctx,
  { cx, medio, base, alto }: Arco,
  de: number,
  a: number,
  punteada: boolean,
  color: string,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = color;
  if (punteada) ctx.setLineDash([0.1, 9]);
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const t = mezclar(de, a, i / 48);
    ctx.lineTo(cx - medio * Math.cos(t), base - alto * Math.sin(t));
  }
  ctx.stroke();
  ctx.restore();
}
function lunita(ctx: Ctx, a: Astro): void {
  const p = lugarEnLaOrbita(a),
    { n } = a,
    v = detras(a),
    m = (p.x - a.arco.cx) / a.arco.medio,
    hondo = Math.sqrt(Math.max(0, 1 - m * m)),
    r = 21 * (v === null ? 1 + 0.14 * hondo : 1 - 0.36 * hondo) + (a.agarrada ? 2.5 : 0);
  ctx.save();
  if (n > 0.02) {
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 5);
    g.addColorStop(0, 'rgba(255,248,226,' + 0.5 * n + ')');
    g.addColorStop(0.35, 'rgba(255,248,226,' + 0.17 * n + ')');
    g.addColorStop(1, 'rgba(255,248,226,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r * 5, p.y - r * 5, r * 10, r * 10);
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, 7);
  ctx.fillStyle = n > 0.5 ? '#d9d3bd' : '#c9c7c0';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = n > 0.5 ? '#f3ecd2' : '#5f6265';
  ctx.stroke();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(p.x - r * 0.16, p.y - r * 0.18, r * 0.9, 0, 7);
  ctx.fillStyle = n > 0.5 ? '#fffbea' : '#fbfaf7';
  ctx.fill();
  // It rolls as it goes round.
  for (const [a, y, q] of [
    [1.1, -0.34, 0.22],
    [1.75, 0.22, 0.3],
    [2.5, -0.12, 0.13],
    [0.55, 0.5, 0.16],
    [2.35, 0.6, 0.12],
    [3.4, -0.42, 0.24],
    [3.9, 0.24, 0.2],
    [5.02, 0.14, 0.25],
    [5.3, 0.46, 0.18],
    [5.9, -0.3, 0.2],
  ] as const) {
    const b = a + m * 1.6 + (v === null ? 0 : Math.PI);
    if (Math.cos(b) < 0.1) continue;
    ctx.beginPath();
    ctx.ellipse(
      p.x + Math.sin(b) * r * 0.92,
      p.y + y * r,
      q * r * Math.max(0.3, Math.cos(b)),
      q * r,
      0,
      0,
      7,
    );
    ctx.fillStyle = 'rgba(120,120,118,.26)';
    ctx.fill();
  }
  ctx.restore();
}

/** What goes behind the island: the far half of the orbit, and the moon when it is there. */
export function pintarLunaDetras(ctx: Ctx, a: Astro): void {
  orbita(ctx, a.arco, 0, -Math.PI, true, tinta(a.n, 0.28 * suave(a.asomo)));
  if (detras(a) !== null) lunita(ctx, a);
}
export function pintarLunaDelante(ctx: Ctx, a: Astro): void {
  ctx.save();
  ctx.globalAlpha = suave(a.asomo);
  orbita(ctx, a.arco, 0, Math.PI, true, tinta(a.n, 0.5));
  if (a.luna > 0.01)
    orbita(ctx, a.arco, 0, Math.acos(1 - 2 * limitar(a.luna, 0, 1)), false, tinta(a.n, 0.75));
  ctx.restore();
  if (detras(a) === null) lunita(ctx, a);
}

/** The sky, with what floats far away. `giro` is how much the camera went round. */
export function pintarCielo(ctx: Ctx, W: number, H: number, n: number, giro: number): void {
  const color = (dia: readonly number[], noche: readonly number[]): string =>
      'rgb(' + dia.map((c, i) => Math.round(mezclar(c, noche[i]!, n))).join() + ')',
    cielo = ctx.createLinearGradient(0, 0, 0, H);
  cielo.addColorStop(0, color([206, 211, 214], [58, 64, 98]));
  cielo.addColorStop(0.55, color([233, 232, 227], [86, 92, 128]));
  cielo.addColorStop(1, color([203, 199, 190], [70, 72, 98]));
  ctx.fillStyle = cielo;
  ctx.fillRect(0, 0, W, H);
  if (n > 0.02) {
    ctx.fillStyle = 'rgba(255,255,255,' + 0.85 * n + ')';
    for (let i = 0; i < 46; i++) {
      const r = 0.8 + azar(i + 300) * 1.3;
      ctx.fillRect(((((azar(i) - giro * 0.5) % 1) + 1) % 1) * W, azar(i + 70) * H, r, r);
    }
  }
  const grande = mezclar(1, 1.7, tramo(W, 360, 1200)),
    donde = (a: number): { x: number; s: number } => ({
      x: W / 2 + Math.sin(a - giro) * W * 0.92,
      s: Math.cos(a - giro),
    }),
    p = donde(0.33);
  if (p.s > 0) {
    const r = 38 * grande,
      y = H * 0.14;
    ctx.beginPath();
    ctx.arc(p.x, y, r, 0, 7);
    ctx.fillStyle = color([213, 215, 215], [82, 88, 124]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.arc(p.x - r * 0.28, y - r * 0.24, r * 0.98, 0, 7);
    ctx.fillStyle = color([223, 224, 223], [94, 100, 137]);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(p.x, y, r * 1.62, r * 0.3, -0.28, -0.42, Math.PI + 0.42);
    ctx.strokeStyle = color([232, 232, 229], [112, 118, 156]);
    ctx.lineWidth = r * 0.13;
    ctx.stroke();
  }
  for (const [a, alto, s] of [
    [-0.5, 0.12, 0.62],
    [0.6, 0.34, 0.42],
    [-0.62, 0.5, 0.32],
    [2.7, 0.13, 0.66],
    [3.6, 0.3, 0.44],
  ] as const) {
    const q = donde(a);
    if (q.s <= 0) continue;
    const l = 34 * s * grande,
      y = H * alto;
    ctx.beginPath();
    ctx.moveTo(q.x - l, y);
    for (const [dx, dy] of [
      [-0.72, 0.5],
      [-0.3, 0.72],
      [-0.08, 1.2],
      [0.22, 0.8],
      [0.62, 0.62],
      [1, 0],
    ] as const)
      ctx.lineTo(q.x + dx * l, y + dy * l);
    ctx.fillStyle = color([190, 187, 180], [82, 86, 120]);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(q.x, y, l, l * 0.3, 0, 0, 7);
    ctx.fillStyle = color([214, 215, 208], [108, 114, 146]);
    ctx.fill();
  }
}
