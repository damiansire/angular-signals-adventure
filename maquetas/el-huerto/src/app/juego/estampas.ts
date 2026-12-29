/* What does not change is drawn once and kept as a picture. */
import type { Ctx } from './juego';

interface Estampa {
  readonly lienzo: HTMLCanvasElement;
  readonly x: number;
  readonly y: number;
  readonly e: number;
}

export class Estampas {
  private readonly hechas = new Map<string, Estampa>();

  /** `caja` is what the drawing takes around 0, 0: left, top, width and height. */
  poner(
    ctx: Ctx,
    clave: string,
    [x, y, w, h]: readonly [number, number, number, number],
    escala: number,
    dibujar: (ctx: Ctx) => void,
  ): void {
    clave += '@' + escala.toFixed(3);
    if (this.hechas.size > 120) this.hechas.clear();
    let q = this.hechas.get(clave);
    if (!q) {
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.ceil(w * escala);
      lienzo.height = Math.ceil(h * escala);
      const c = lienzo.getContext('2d')!;
      c.setTransform(escala, 0, 0, escala, -x * escala, -y * escala);
      dibujar(c);
      q = { lienzo, x, y, e: escala };
      this.hechas.set(clave, q);
    }
    ctx.drawImage(q.lienzo, q.x, q.y, q.lienzo.width / q.e, q.lienzo.height / q.e);
  }
}
