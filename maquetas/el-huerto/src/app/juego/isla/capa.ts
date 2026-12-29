/* The ground only changes when the camera moves: while it is still, it is a picture. */
import type { Ctx } from '../juego';
import type { Punto } from '../soga';
import { K, type Camara } from './camara';

interface Pedido {
  /** What it looks like depends on this. */
  readonly clave: string;
  /** From where it is drawn, and from where it is seen: in between, the picture leans. */
  readonly cam: Camara;
  readonly vista: Camara;
  /** It is kept from the first time, because it is going to be seen for long. */
  readonly quieta: boolean;
  /** Its border on the screen, and how far below it there is something. */
  readonly borde: readonly Punto[];
  readonly hondo: number;
  readonly W: number;
  readonly H: number;
  readonly fino: number;
}

export class Capa {
  private hecha: { lienzo: HTMLCanvasElement; x: number; y: number } | null = null;
  private clave = '';

  olvidar(): void {
    this.hecha = null;
    this.clave = '';
  }

  poner(
    ctx: Ctx,
    { clave, cam, vista, quieta, borde, hondo, W, H, fino }: Pedido,
    pintar: (c: Ctx) => void,
  ): void {
    if (clave !== this.clave) {
      this.clave = clave;
      this.hecha = null;
      if (!quieta) {
        pintar(ctx);
        return;
      }
    }
    if (!this.hecha) {
      const xs = borde.map((p) => p.x),
        ys = borde.map((p) => p.y),
        x = Math.max(-40, Math.min(...xs) - 8),
        y = Math.max(-8, Math.min(...ys) - 14 * cam.zoom),
        w = Math.min(W + 40, Math.max(...xs) + 8) - x,
        h = Math.min(H + 8, Math.max(...ys) + hondo * 1.2) - y,
        lienzo = document.createElement('canvas');
      lienzo.width = Math.max(1, Math.ceil(w * fino));
      lienzo.height = Math.max(1, Math.ceil(h * fino));
      const c = lienzo.getContext('2d')!;
      c.setTransform(fino, 0, 0, fino, -x * fino, -y * fino);
      pintar(c);
      this.hecha = { lienzo, x, y };
    }
    const { lienzo, x, y } = this.hecha,
      d = vista.giro - cam.giro;
    ctx.save();
    if (d) {
      ctx.translate(cam.c.x, cam.c.y);
      ctx.transform(Math.cos(d), Math.sin(d) * K, -Math.sin(d) / K, Math.cos(d), 0, 0);
      ctx.translate(-cam.c.x, -cam.c.y);
    }
    ctx.drawImage(lienzo, x, y, lienzo.width / fino, lienzo.height / fino);
    ctx.restore();
  }
}
