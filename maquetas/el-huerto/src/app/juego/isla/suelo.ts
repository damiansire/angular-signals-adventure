/* The island: its shore, the rock it hangs from, and the bed where things are sown. */
import { azar, limitar } from '../muelle';
import type { Ctx } from '../juego';
import type { Punto } from '../soga';
import type { Camara } from './camara';

export interface Forma {
  /** Half of its length. */
  readonly a: number;
  readonly atras: number;
  readonly frente: number;
  /** Between a circle, 2, and a rectangle. If it says nothing, almost a rectangle. */
  readonly cuadrada?: number;
}
export const redonda = (radio: number): Forma => ({
  a: radio,
  atras: radio,
  frente: radio,
  cuadrada: 2,
});
const PUNTAS = 96;

const medidas = (f: Forma): { yc: number; b: number; cuadrada: number } => ({
  yc: (f.frente - f.atras) / 2,
  b: (f.frente + f.atras) / 2,
  cuadrada: f.cuadrada ?? 4,
});

export function contorno(f: Forma, ruido = 1): Punto[] {
  const { yc, b, cuadrada } = medidas(f);
  return Array.from({ length: PUNTAS }, (_, i) => {
    const t = (i / PUNTAS) * Math.PI * 2,
      c = Math.cos(t),
      s = Math.sin(t),
      r =
        (Math.abs(c) ** cuadrada + Math.abs(s) ** cuadrada) ** (-1 / cuadrada) *
        (1 + ruido * (0.014 * Math.sin(3 * t + 1) + 0.01 * Math.sin(7 * t + 0.4)));
    return { x: f.a * c * r, y: yc + b * s * r };
  });
}
export function dentro(f: Forma, x: number, y: number, margen = 0): boolean {
  const { yc, b, cuadrada } = medidas(f);
  return (
    (Math.abs(x) / (f.a - margen)) ** cuadrada + (Math.abs(y - yc) / (b - margen)) ** cuadrada < 1
  );
}

export function camino(puntos: readonly Punto[]): Path2D {
  const p = new Path2D();
  puntos.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)));
  p.closePath();
  return p;
}

const entre = (a: readonly number[], b: readonly number[], t: number): string =>
  'rgb(' + a.map((v, i) => Math.round(v + (b[i]! - v) * limitar(t, 0, 1))).join() + ')';
const ROCA_OSCURA = [92, 87, 80],
  ROCA_CLARA = [196, 190, 179],
  TIERRA_OSCURA = [96, 89, 79],
  TIERRA_CLARA = [158, 149, 135],
  /** Ring by ring: how far down, how far to the middle sideways, and how far to the middle backwards. */
  BAJA = [0, 0.13, 0.36, 0.6, 0.82, 1],
  LADO = [0, 0.004, 0.05, 0.17, 0.36, 0.6],
  ATRAS = [0, 0, 0.03, 0.08, 0.17, 0.3];

/** Which way each point of the shore looks, once turned: to the right, and to us. */
function haciaDonde(puntos: readonly Punto[], cam: Camara): { x: number; d: number }[] {
  const n = puntos.length;
  return puntos.map((_, i) => {
    const a = puntos[(i + n - 1) % n]!,
      b = puntos[(i + 1) % n]!,
      nx = b.y - a.y,
      ny = a.x - b.x,
      l = Math.hypot(nx, ny) || 1;
    return { x: (nx * cam.cos - ny * cam.sin) / l, d: (nx * cam.sin + ny * cam.cos) / l };
  });
}

/** From one end of what is seen to the other, by the near side. One of each three, and always the same ones. */
export function porDelante(q: readonly Punto[]): number[] {
  const n = q.length;
  let i0 = 0,
    i1 = 0;
  q.forEach((p, i) => {
    if (p.x < q[i0]!.x) i0 = i;
    if (p.x > q[i1]!.x) i1 = i;
  });
  const largo = (d: number): number => ((((i1 - i0) * d) % n) + n) % n,
    altura = (d: number): number => q[(((i0 + d * Math.round(largo(d) / 2)) % n) + n) % n]!.y,
    d = altura(1) > altura(-1) ? 1 : -1,
    columnas: number[] = [];
  for (let k = 0; k <= largo(d); k++) {
    const i = (((i0 + d * k) % n) + n) % n;
    if (k === 0 || i === i1 || i % 3 === 0) columnas.push(i);
  }
  return columnas;
}

/** The rock is only seen where the shore looks at us. The faces belong to the island: they turn with it. */
export function pintarRisco(ctx: Ctx, puntos: readonly Punto[], cam: Camara, hondo: number): void {
  const q = puntos.map((p) => cam.en(p.x, p.y)),
    mira = haciaDonde(puntos, cam),
    n = q.length,
    columnas = porDelante(q),
    xs = q.map((p) => p.x),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    cx = (x0 + x1) / 2,
    cy = q.reduce((s, p) => s + p.y, 0) / n,
    anillo = (i: number, r: number): Punto => {
      const p = q[i]!,
        u = limitar((p.x - cx) / ((x1 - x0) / 2), -1, 1),
        d =
          hondo *
          (0.46 + 0.54 * Math.sqrt(1 - u * u)) *
          (1 + (azar(Math.round(i / 3) + 5) - 0.5) * 0.34 * BAJA[r]!);
      return { x: p.x + (cx - p.x) * LADO[r]!, y: p.y + (cy - p.y) * ATRAS[r]! + d * BAJA[r]! };
    },
    caras: { cara: Path2D; color: string; lado: number }[] = [],
    todo = new Path2D();
  for (let c = 0; c < columnas.length - 1; c++) {
    const i = columnas[c]!,
      j = columnas[c + 1]!,
      luz = 0.52 - 0.32 * ((mira[i]!.x + mira[j]!.x) / 2),
      lado = Math.abs(c + 0.5 - (columnas.length - 1) / 2);
    for (let r = 0; r < 5; r++) {
      const cara = camino([anillo(i, r), anillo(j, r), anillo(j, r + 1), anillo(i, r + 1)]),
        t = luz - 0.24 * BAJA[r]! + (azar(i * 7 + r * 13) - 0.5) * 0.24;
      todo.addPath(cara);
      caras.push({
        cara,
        lado,
        color:
          r === 0 ? entre(TIERRA_OSCURA, TIERRA_CLARA, t + 0.1) : entre(ROCA_OSCURA, ROCA_CLARA, t),
      });
    }
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#46423c';
  ctx.lineWidth = 3.4;
  ctx.stroke(todo);
  ctx.lineWidth = 0.8;
  // The ones of the ends turn inwards, behind the ones of the middle.
  caras.sort((a, b) => b.lado - a.lado);
  for (const { cara, color } of caras) {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.fill(cara);
    ctx.stroke(cara);
  }
}

/** The grass, which hangs a bit over the rock. */
export function pintarPasto(
  ctx: Ctx,
  puntos: readonly Punto[],
  cam: Camara,
  estirar: (p: Punto) => Punto,
  f: Forma,
  libre: (x: number, y: number) => boolean,
): void {
  const arriba = camino(puntos.map((p) => cam.en(p.x, p.y))),
    z = cam.zoom,
    { yc, b } = medidas(f);
  ctx.save();
  ctx.translate(0, 6 * Math.sqrt(z));
  ctx.strokeStyle = '#4a4e48';
  ctx.lineWidth = 2;
  ctx.stroke(arriba);
  ctx.fillStyle = '#8f9588';
  ctx.fill(arriba);
  ctx.restore();
  ctx.strokeStyle = '#767b70';
  ctx.lineWidth = 3;
  ctx.stroke(arriba);
  ctx.fillStyle = '#c3c7bb';
  ctx.fill(arriba);
  ctx.strokeStyle = '#dde1d5';
  ctx.lineWidth = 1.4;
  ctx.stroke(arriba);
  ctx.save();
  ctx.clip(arriba);
  ctx.fillStyle = 'rgba(222,226,214,.5)';
  for (let i = 0; i < 9; i++) {
    const m = estirar({
        x: (azar(i + 3) * 2 - 1) * f.a * 0.9,
        y: yc + (azar(i + 21) * 2 - 1) * b * 0.9,
      }),
      p = cam.en(m.x, m.y),
      r = (26 + azar(i + 8) * 40) * z;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  for (let i = 0; i < 54; i++) {
    const x = (azar(i + 50) * 2 - 1) * f.a * 0.95,
      y = yc + (azar(i + 150) * 2 - 1) * b * 0.95;
    if (!libre(x, y) || !dentro(f, x, y, 10)) continue;
    const m = estirar({ x, y }),
      p = cam.en(m.x, m.y),
      l = (3.4 + azar(i) * 3) * Math.sqrt(z);
    for (const [dx, dy] of [
      [-0.75, -0.7],
      [-0.1, -1.35],
      [0.6, -0.9],
    ] as const) {
      ctx.moveTo(p.x + dx * l * 0.35, p.y);
      ctx.quadraticCurveTo(p.x + dx * l * 0.4, p.y + dy * l * 0.6, p.x + dx * l, p.y + dy * l);
    }
  }
  ctx.strokeStyle = '#a2a89a';
  ctx.lineWidth = 1.2 * Math.sqrt(z);
  ctx.lineCap = 'round';
  ctx.stroke();
}

export interface Labrada {
  /** The furrows, in pieces: whole lines would be the boards of a floor. */
  readonly surcos: readonly (readonly [Punto, Punto, Punto])[];
  readonly terrones: readonly (Punto & { readonly r: number })[];
}
/** The earth of a round bed, once worked. */
export function labrar(radio: number, paso = 24): Labrada {
  const surcos: [Punto, Punto, Punto][] = [],
    terrones: (Punto & { r: number })[] = [];
  for (let i = -Math.floor(radio / paso), n = 0; i <= radio / paso; i++) {
    const y = (i + 0.5) * paso,
      fin = Math.sqrt(Math.max(0, (radio - 10) ** 2 - y * y));
    for (let x = -fin + azar(i + 40) * 14; x < fin - 12; n++) {
      const l = Math.min(fin - x, 18 + azar(n + 5) * 38);
      surcos.push([
        { x, y: y + azar(n) * 4 },
        { x: x + l / 2, y: y + (azar(n + 9) - 0.5) * 9 },
        { x: x + l, y: y + azar(n + 3) * 4 },
      ]);
      x += l + 7 + azar(n + 21) * 15;
      if (n % 2) continue;
      const t = { x: x - 5, y: y + (azar(n + 33) - 0.5) * paso, r: 1.6 + azar(n + 71) * 2.4 };
      if (Math.hypot(t.x, t.y) < radio - 9) terrones.push(t);
    }
  }
  return { surcos, terrones };
}

/** A bed of earth, a step higher than the grass. */
export function pintarCantero(
  ctx: Ctx,
  puntos: readonly Punto[],
  cam: Camara,
  alto: number,
  { surcos, terrones }: Labrada,
): void {
  const abajo = puntos.map((p) => cam.en(p.x, p.y)),
    arriba = puntos.map((p) => cam.en(p.x, p.y, alto)),
    mira = haciaDonde(puntos, cam),
    n = puntos.length;
  ctx.strokeStyle = '#4f4a42';
  ctx.lineWidth = 2.4;
  ctx.stroke(camino(abajo));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (mira[i]!.d < -0.05) continue;
    const cara = camino([abajo[i]!, abajo[j]!, arriba[j]!, arriba[i]!]);
    ctx.fillStyle = ctx.strokeStyle = entre(TIERRA_OSCURA, TIERRA_CLARA, 0.32 - 0.4 * mira[i]!.x);
    ctx.lineWidth = 0.8;
    ctx.fill(cara);
    ctx.stroke(cara);
  }
  const tapa = camino(arriba);
  ctx.fillStyle = '#9d9588';
  ctx.fill(tapa);
  ctx.strokeStyle = '#c0b9ab';
  ctx.lineWidth = 1.3;
  ctx.stroke(tapa);
  // Each furrow has its shade, and the light on the ridge next to it.
  const linea = new Path2D(),
    z = Math.sqrt(cam.zoom);
  for (const s of surcos) {
    const [p, m, q] = s.map((a) => cam.en(a.x, a.y, alto)) as [Punto, Punto, Punto];
    linea.moveTo(p.x, p.y);
    linea.quadraticCurveTo(m.x, m.y, q.x, q.y);
  }
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(0, 2.6 * z);
  ctx.strokeStyle = 'rgba(192,184,170,.5)';
  ctx.lineWidth = 3 * z;
  ctx.stroke(linea);
  ctx.restore();
  ctx.strokeStyle = 'rgba(98,90,79,.6)';
  ctx.lineWidth = 3.4 * z;
  ctx.stroke(linea);
  for (const [color, sube] of [
    ['rgba(82,75,66,.55)', 0],
    ['#b9b1a3', 0.45],
  ] as const) {
    ctx.beginPath();
    for (const t of terrones) {
      const p = cam.en(t.x, t.y, alto),
        r = t.r * cam.zoom * (sube ? 0.82 : 1.15);
      ctx.moveTo(p.x + r, p.y - r * sube);
      ctx.ellipse(p.x, p.y - r * sube, r, r * 0.74, 0, 0, 7);
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
}
