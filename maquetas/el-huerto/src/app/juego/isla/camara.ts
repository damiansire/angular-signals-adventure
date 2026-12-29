/* One sum projects everything: the ground, seen from above at an angle, and what stands on it. Canvas 2D, nothing else. */
import type { Punto } from '../soga';

/** A circle on the ground is an ellipse this much lower. */
export const K = 0.56;

export interface Punto3 {
  readonly x: number;
  /** To the front. */
  readonly y: number;
  /** Up. */
  readonly z: number;
}

export class Camara {
  readonly cos: number;
  readonly sin: number;

  /** It goes round the world by `giro`, and what is at `o` in the world is seen at `c`. */
  constructor(
    readonly giro: number,
    readonly zoom: number,
    readonly o: Punto3,
    readonly c: Punto,
  ) {
    this.cos = Math.cos(giro);
    this.sin = Math.sin(giro);
  }

  en(x: number, y: number, z = 0): Punto {
    const { cos, sin, zoom, o, c } = this,
      dx = x - o.x,
      dy = y - o.y;
    return {
      x: c.x + (dx * cos - dy * sin) * zoom,
      y: c.y + ((dx * sin + dy * cos) * K - (z - o.z)) * zoom,
    };
  }
  /** What has more of it is nearer, and is drawn later. */
  hondo(x: number, y: number): number {
    return x * this.sin + y * this.cos;
  }
  /** What to walk in the world to go this far on the screen, over the ground. */
  paso(dx: number, dy: number): Punto {
    const u = dx / this.zoom,
      v = dy / this.zoom / K;
    return { x: u * this.cos + v * this.sin, y: v * this.cos - u * this.sin };
  }
  /** The place of the ground, at the height `z`, that is under a point of the screen. */
  suelo(p: Punto, z = 0): Punto {
    const { zoom, o, c } = this,
      d = this.paso(p.x - c.x, p.y - c.y + (z - o.z) * zoom);
    return { x: o.x + d.x, y: o.y + d.y };
  }
}

export interface Tabla {
  /** The way of its lower border on the screen: never backwards, because it can be read on both sides. */
  readonly a: number;
  readonly b: number;
  /** Where its thickness goes. */
  readonly gx: number;
  readonly gy: number;
}
/** A board that stands, turned by `giro`. */
export function tabla(giro: number): Tabla {
  const s = Math.cos(giro) < 0 ? -1 : 1,
    cos = Math.cos(giro) * s,
    sin = Math.sin(giro) * s;
  return { a: cos, b: sin * K, gx: sin, gy: -cos * K };
}
