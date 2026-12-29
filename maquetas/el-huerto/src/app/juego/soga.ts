/* A rope with both ends held: it hangs, it swings and it gets tight. */
export interface Punto {
  readonly x: number;
  readonly y: number;
}
interface Eslabon {
  x: number;
  y: number;
  ax: number;
  ay: number;
}
const PASO = 1 / 120;

export class Soga {
  private readonly p: Eslabon[] = [];
  private sobra = 0;
  private movido = 99;

  constructor(private readonly n = 15) {}

  get puntos(): readonly Punto[] {
    return this.p;
  }
  get quieta(): boolean {
    return this.movido < 0.02;
  }

  /** Leaves it hanging between the two points, still. */
  colocar(a: Punto, b: Punto, largo: number): void {
    this.p.length = 0;
    const cuelga =
      Math.sqrt(Math.max(0, largo ** 2 - Math.hypot(b.x - a.x, b.y - a.y) ** 2)) * 0.42;
    for (let i = 0; i < this.n; i++) {
      const t = i / (this.n - 1),
        x = a.x + (b.x - a.x) * t,
        y = a.y + (b.y - a.y) * t + Math.sin(Math.PI * t) * cuelga;
      this.p.push({ x, y, ax: x, ay: y });
    }
    this.movido = 99;
  }

  /** A pluck across it, as on a string. */
  pulsar(fuerza: number): void {
    const a = this.p[0]!,
      b = this.p[this.n - 1]!,
      l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.p.forEach((q, i) => {
      const f = Math.sin(Math.PI * (i / (this.n - 1))) * fuerza;
      q.ax += ((b.y - a.y) / l) * f;
      q.ay -= ((b.x - a.x) / l) * f;
    });
    this.movido = 99;
  }

  avanzar(dt: number, a: Punto, b: Punto, largo: number): void {
    this.sobra = Math.min(this.sobra + dt, 0.05);
    const tramo = largo / (this.n - 1);
    while (this.sobra >= PASO) {
      this.sobra -= PASO;
      let suma = 0;
      for (let i = 1; i < this.n - 1; i++) {
        const q = this.p[i]!,
          vx = (q.x - q.ax) * 0.984,
          vy = (q.y - q.ay) * 0.984;
        q.ax = q.x;
        q.ay = q.y;
        q.x += vx;
        q.y += vy + 1500 * PASO * PASO;
      }
      // The ends go where they are taken. That they were moved once does not mean that they still move.
      for (const [q, { x, y }] of [
        [this.p[0]!, a],
        [this.p[this.n - 1]!, b],
      ] as const)
        Object.assign(q, { ax: q.x, ay: q.y, x, y });
      for (let v = 0; v < 16; v++)
        for (let i = 1; i < this.n; i++) {
          const q = this.p[i - 1]!,
            r = this.p[i]!,
            dx = r.x - q.x,
            dy = r.y - q.y,
            l = Math.hypot(dx, dy) || 0.001,
            f = (l - tramo) / l,
            fijoQ = i === 1,
            fijoR = i === this.n - 1;
          if (fijoQ && fijoR) continue;
          const mq = fijoQ ? 0 : fijoR ? 1 : 0.5,
            mr = fijoR ? 0 : fijoQ ? 1 : 0.5;
          q.x += dx * f * mq;
          q.y += dy * f * mq;
          r.x -= dx * f * mr;
          r.y -= dy * f * mr;
        }
      for (const q of this.p) suma = Math.max(suma, Math.abs(q.x - q.ax) + Math.abs(q.y - q.ay));
      this.movido = suma;
    }
  }
}

export const COLOR_DE_SOGA = '#cf6a2e';

/** The rope goes through these points. */
export function pintarSoga(
  ctx: CanvasRenderingContext2D,
  puntos: readonly Punto[],
  grueso: number,
  brillo = 0,
): void {
  if (puntos.length < 2) return;
  const camino = new Path2D();
  camino.moveTo(puntos[0]!.x, puntos[0]!.y);
  for (let i = 1; i < puntos.length - 1; i++) {
    const q = puntos[i]!,
      r = puntos[i + 1]!;
    camino.quadraticCurveTo(q.x, q.y, (q.x + r.x) / 2, (q.y + r.y) / 2);
  }
  camino.lineTo(puntos.at(-1)!.x, puntos.at(-1)!.y);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (brillo > 0) {
    ctx.globalAlpha *= 0.4 * brillo;
    ctx.strokeStyle = '#ffd2a8';
    ctx.lineWidth = grueso * 2.6;
    ctx.stroke(camino);
    ctx.globalAlpha /= 0.4 * brillo;
  }
  ctx.strokeStyle = '#7d3a14';
  ctx.lineWidth = grueso;
  ctx.stroke(camino);
  ctx.strokeStyle = COLOR_DE_SOGA;
  ctx.lineWidth = grueso * 0.68;
  ctx.stroke(camino);
  if (grueso > 4) {
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(255,214,170,.55)';
    ctx.setLineDash([grueso * 0.45, grueso * 0.75]);
    ctx.lineWidth = grueso * 0.42;
    ctx.stroke(camino);
  }
  ctx.restore();
}

/**
 * The turns of the rope around something. `aprieta` goes from 0, loose, to 1, tight. Over 1 it bites.
 */
export function pintarNudo(
  ctx: CanvasRenderingContext2D,
  { x, y }: Punto,
  rx: number,
  aprieta: number,
  grueso: number,
  brillo = 0,
): void {
  const suelto = 1 + (1 - aprieta) * 0.55,
    r = rx * suelto,
    ry = grueso * 0.7 * suelto;
  for (const d of [-0.62, 0.62]) {
    const vuelta: Punto[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (i / 8);
      vuelta.push({ x: x - Math.cos(a) * r, y: y + d * grueso * suelto + Math.sin(a) * ry });
    }
    pintarSoga(ctx, vuelta, grueso, brillo);
  }
  const nx = x + r * 0.34,
    ny = y + ry * 0.9;
  for (const [dx, dy] of [
    [grueso * 1.5, grueso * 1.9],
    [grueso * 0.2, grueso * 2.4],
  ] as const)
    pintarSoga(
      ctx,
      [
        { x: nx, y: ny },
        { x: nx + dx * 0.4, y: ny + dy * 0.6 },
        { x: nx + dx, y: ny + dy * (0.8 + 0.2 * suelto) },
      ],
      grueso * 0.72,
    );
  ctx.beginPath();
  ctx.ellipse(nx, ny, grueso * 0.95 * suelto, grueso * 0.8 * suelto, 0.4, 0, 7);
  ctx.fillStyle = COLOR_DE_SOGA;
  ctx.strokeStyle = '#7d3a14';
  ctx.lineWidth = Math.max(1, grueso * 0.2);
  ctx.fill();
  ctx.stroke();
}
