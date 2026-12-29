/* The same plants, with leaves all around: when the camera turns, they turn. Greys, with one light from the left. */
import { azar, limitar, suave } from '../muelle';
import { Pincel, SUELTA, TINTA, barbas, caracol, type P2, type Tension } from '../plantas';
import type { Ctx } from '../juego';
import { K } from './camara';

const tonos = new Map<string, string>();
/** Lighter over 0, darker under it. */
export function tono(color: string, f: number): string {
  const clave = color + f.toFixed(2);
  let t = tonos.get(clave);
  if (!t) {
    const hacia = f > 0 ? [255, 255, 252] : [44, 45, 48],
      c = [1, 3, 5].map((i, k) =>
        Math.round(
          parseInt(color.slice(i, i + 2), 16) * (1 - Math.abs(f)) + hacia[k]! * Math.abs(f),
        ),
      );
    t = 'rgb(' + c.join() + ')';
    tonos.set(clave, t);
  }
  return t;
}

interface Hoja {
  /** Where it comes out of: how far from the stem, and how high. */
  readonly r?: number;
  readonly z?: number;
  /** How much it looks up when it comes out, and how much of that it loses. */
  readonly sube: number;
  readonly cae?: number;
  readonly picos?: number;
  readonly cabo?: number;
  /** Wide at its end, as the ones of a lettuce. */
  readonly redonda?: boolean;
}

class Cincel {
  private readonly partes: { readonly d: number; readonly pinta: () => void }[] = [];
  private readonly cos: number;
  private readonly sin: number;
  readonly plano: Pincel;

  constructor(
    private readonly ctx: Ctx,
    private readonly s: number,
    private readonly t: Tension,
    private readonly giro: number,
  ) {
    this.cos = Math.cos(giro);
    this.sin = Math.sin(giro);
    this.plano = new Pincel(ctx, s, t);
  }

  /** The nearest at the end. */
  pintar(): void {
    this.partes.sort((a, b) => a.d - b.d);
    for (const p of this.partes) p.pinta();
  }
  parte(d: number, pinta: () => void): void {
    this.partes.push({ d, pinta });
  }

  /** From the plant, already turned, to the canvas: through the hand that stretches it. */
  private en(x: number, y: number, z: number): P2 {
    const { t, s } = this,
      alto = Math.max(0, z * s),
      agarre = Math.max(t.agarre, 8),
      k = alto >= agarre ? 1 : suave(alto / agarre),
      estirado = Math.max(0, -t.ty - t.raiz),
      fino = 1 - limitar(estirado / 170, 0, 0.42) * Math.sin(Math.PI * Math.min(1, alto / agarre)),
      vuelo = alto * Math.sin(t.balanceo * (0.35 + alto / 80));
    return [
      x * s * (1 + t.aplaste * 0.6) * fino + t.tx * k + vuelo,
      y * K * s - z * s * (1 - t.aplaste) - t.raiz * (1 - k) + t.ty * k,
    ];
  }
  private girado(x: number, y: number): P2 {
    return [x * this.cos - y * this.sin, x * this.sin + y * this.cos];
  }
  private linea(puntos: readonly P2[], cierra = false): void {
    const { ctx } = this;
    ctx.beginPath();
    puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (cierra) ctx.closePath();
  }

  /** A leaf folded along its middle: one half in the light, and the other one not. */
  hoja(rumbo: number, largo: number, ancho: number, color: string, o: Hoja): void {
    const { r: r0 = 1, z: z0 = 0, sube, cae = 0.6, picos = 0, cabo = 0, redonda = false } = o,
      a = rumbo + this.giro,
      ca = Math.cos(a),
      sa = Math.sin(a),
      n = redonda ? 15 : 11;
    this.parte(sa * (r0 + largo * 0.42), () => {
      const eje: P2[] = [],
        izq: P2[] = [],
        der: P2[] = [];
      let r = r0,
        z = z0,
        el = sube;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          lleno = redonda
            ? 0.3 * (1 - t) +
              Math.sin(Math.PI * t ** 1.75) ** 0.6 * (1 + 0.09 * Math.cos(t * Math.PI * 9))
            : t < cabo
              ? 0.09
              : Math.sin(Math.PI * Math.min(1, ((t - cabo) / (1 - cabo)) ** 0.8)),
          w = ancho * lleno * (picos ? 0.8 + 0.3 * Math.cos(t * Math.PI * 2 * picos) : 1) + 0.5,
          x = ca * r,
          y = sa * r;
        eje.push(this.en(x, y, z));
        // The borders are higher than the middle: seen from the side it still has a width.
        izq.push(this.en(x + sa * w, y - ca * w, z + w * 0.42));
        der.push(this.en(x - sa * w, y + ca * w, z + w * 0.42));
        el -= cae / n;
        r += (Math.cos(el) * largo) / n;
        z = Math.max(0.6, z + (Math.sin(el) * largo) / n);
      }
      const { ctx, s } = this,
        haciaLaLuz = -0.75 * ca - 0.66 * sa,
        izqClara = -0.75 * sa + 0.66 * ca > 0,
        claro = tono(color, 0.16 + 0.1 * haciaLaLuz),
        oscuro = tono(color, -0.16 + 0.08 * haciaLaLuz);
      this.linea([...izq, ...[...eje].reverse()], true);
      ctx.fillStyle = izqClara ? claro : oscuro;
      ctx.fill();
      this.linea([...der, ...[...eje].reverse()], true);
      ctx.fillStyle = izqClara ? oscuro : claro;
      ctx.fill();
      this.linea([...izq, ...[...der].reverse()], true);
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      this.linea(eje);
      ctx.strokeStyle = 'rgba(50,54,56,.45)';
      ctx.lineWidth = Math.max(0.6, s);
      ctx.stroke();
    });
  }

  /** A leaf that is only threads. */
  fronda(rumbo: number, largo: number, color: string, sube: number, cae: number): void {
    const a = rumbo + this.giro,
      ca = Math.cos(a),
      sa = Math.sin(a),
      c = tono(color, 0.16 * (-0.75 * ca - 0.66 * sa) + (sa > 0.2 ? 0.08 : -0.1));
    this.parte(sa * largo * 0.3, () => {
      const { ctx, s } = this,
        eje: P2[] = [],
        n = 12;
      let r = 1,
        z = 4,
        el = sube;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          p = this.en(ca * r, sa * r, z),
          w = 9 * (1.2 - t);
        eje.push(p);
        if (t > 0.3)
          for (const l of [-1, 1]) {
            const q = this.en(
              ca * (r + w * 0.5) - sa * w * l,
              sa * (r + w * 0.5) + ca * w * l,
              z + w * 0.75,
            );
            ctx.moveTo(p[0], p[1]);
            ctx.lineTo(q[0], q[1]);
          }
        el -= cae / n;
        r += (Math.cos(el) * largo) / n;
        z += (Math.sin(el) * largo) / n;
      }
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.5 * Math.max(0.55, s);
      ctx.stroke();
      this.linea(eje);
      ctx.lineWidth = 2 * Math.max(0.55, s);
      ctx.stroke();
    });
  }

  tallo(
    puntos: readonly (readonly [number, number, number])[],
    ancho: number,
    color: string,
    d = 0,
  ): void {
    this.parte(d, () => {
      const { ctx, s } = this,
        q = puntos.map(([x, y, z]) => this.en(...this.girado(x, y), z)),
        w = ancho * Math.max(0.55, s);
      this.linea(q);
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = w + 2.2;
      ctx.stroke();
      ctx.strokeStyle = tono(color, -0.12);
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.save();
      ctx.translate(-w * 0.22, 0);
      ctx.strokeStyle = tono(color, 0.2);
      ctx.lineWidth = w * 0.42;
      ctx.stroke();
      ctx.restore();
    });
  }

  bola(
    x: number,
    y: number,
    z: number,
    r: number,
    color: string,
    o: { alta?: number; encima?: (en: (dx: number, dz: number) => P2) => void; d?: number } = {},
  ): void {
    const { alta = 1, encima } = o,
      [gx, gy] = this.girado(x, y);
    this.parte(o.d ?? gy, () => {
      const { ctx } = this,
        en = (dx: number, dz: number): P2 => this.en(gx + dx, gy, z + dz),
        vuelta = (cx: number, cz: number, q: number): P2[] =>
          Array.from({ length: 18 }, (_, i) => {
            const a = (i / 18) * Math.PI * 2;
            return en(cx + Math.cos(a) * q, cz + Math.sin(a) * q * alta);
          });
      this.linea(vuelta(0, 0, r), true);
      ctx.fillStyle = tono(color, -0.2);
      ctx.fill();
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      this.linea(vuelta(-r * 0.13, r * 0.15 * alta, r * 0.82), true);
      ctx.fillStyle = color;
      ctx.fill();
      this.linea(vuelta(-r * 0.36, r * 0.42 * alta, r * 0.3), true);
      ctx.fillStyle = tono(color, 0.55);
      ctx.fill();
      encima?.(en);
    });
  }
}

const vuelta = (i: number, n: number, desde = 0): number => desde + (i / n) * Math.PI * 2;

const COPAS: Readonly<Record<string, (c: Cincel, sena: number) => void>> = {
  rábano(c) {
    const v = '#7b837d';
    for (let i = 0; i < 9; i++)
      if (i % 2)
        c.hoja(vuelta(i, 9, 0.3), 35, 8.5, v, {
          z: 7,
          sube: 0.72,
          cae: 0.75,
          picos: 3,
          cabo: 0.24,
        });
      else
        c.hoja(vuelta(i, 9, 0.3), 46, 9, v, { z: 7, sube: 1.24, cae: 0.7, picos: 3, cabo: 0.24 });
    c.hoja(1.1, 49, 9, v, { z: 7, sube: 1.5, cae: 0.25, picos: 3, cabo: 0.24 });
  },
  lechuga(c, sena) {
    const espigada = sena % 2 === 1;
    for (let i = 0; i < 7; i++)
      c.hoja(vuelta(i, 7, 0.2), 29, 13.5, '#b3bab0', { z: 1, sube: 0.62, cae: 0.9, redonda: true });
    for (let i = 0; i < 6; i++)
      c.hoja(vuelta(i, 6, 0.55), 26, 13, '#c3cabf', {
        z: 1,
        r: 3,
        sube: 1.12,
        cae: 0.45,
        redonda: true,
      });
    c.bola(0, 0, 17, 15.5, '#d6dcd2', {
      alta: 0.94,
      d: 3,
      encima: () => {
        c.plano.trazo(
          [
            [-11, -15],
            [-3, -27],
            [9, -21],
          ],
          1.2,
          '#8b9289',
        );
        c.plano.trazo(
          [
            [-7, -8],
            [2, -18],
            [12, -12],
          ],
          1.2,
          '#8b9289',
        );
      },
    });
    if (espigada) {
      c.tallo(
        [
          [0, 0, 30],
          [1, 0, 48],
          [-1, 0, 66],
        ],
        3.6,
        '#8f968c',
        3.2,
      );
      c.hoja(3.3, 15, 4.4, '#b3bab0', { z: 42, sube: 0.6 });
      c.hoja(0.4, 14, 4.4, '#b3bab0', { z: 50, sube: 0.6 });
      for (const [x, y, z] of [
        [-5, -2, 67],
        [5, 1, 68],
        [-1, 3, 74],
      ] as const)
        c.bola(x, y, z, 4.8, '#f6f5f0', { d: 3.4 + y * 0.01 });
    } else if (sena) c.parte(3.4, () => caracol(c.plano, 5, -36));
  },
  zanahoria(c) {
    const v = '#6d746f';
    for (let i = 0; i < 9; i++)
      c.fronda(vuelta(i, 9, 0.15), i % 2 ? 48 : 58, v, i % 2 ? 0.98 : 1.28, 0.55);
    c.fronda(1.2, 60, v, 1.52, 0.1);
  },
  papa(c) {
    const v = '#8f958d';
    c.tallo(
      [
        [0, 0, 0],
        [-3, 0, 16],
        [-8, 0, 30],
      ],
      2.2,
      v,
      -0.4,
    );
    c.tallo(
      [
        [0, 0, 0],
        [3, 0, 18],
        [6, 0, 36],
      ],
      2.2,
      v,
      -0.3,
    );
    for (let i = 0; i < 12; i++)
      c.hoja(i * 2.4 + 0.5, 23 - i * 0.45, 9.4, v, {
        z: 5 + i * 2.7,
        r: 2,
        sube: 0.55 + i * 0.035,
        cae: 0.9,
      });
    c.bola(0, 2, 46, 4.8, '#f4f3ee', { d: 9 });
    c.bola(0, 2, 46, 1.6, '#8d8880', { d: 9.1 });
  },
  tomate(c) {
    c.tallo(
      [
        [0, 0, 0],
        [3, 0, 26],
        [-2, 0, 50],
        [1, 0, 78],
      ],
      3,
      '#6b726c',
      -0.2,
    );
    for (let i = 0; i < 9; i++)
      c.hoja(i * 2.4 + 0.4, 26 - i * 1.3, 7, '#767d77', {
        z: 13 + i * 7.6,
        r: 1,
        sube: 0.42,
        cae: 0.95,
        picos: 3,
      });
    for (const [a, z, r] of [
      [1.25, 21, 8.6],
      [2.7, 40, 8],
      [0.2, 45, 7.6],
      [4.5, 31, 7.6],
      [1.9, 60, 6],
    ] as const)
      c.bola(Math.cos(a) * 11, Math.sin(a) * 11, z, r, '#dedad3', {
        encima: (en) => {
          c.plano.ctx.beginPath();
          for (const dx of [-0.42, 0, 0.42]) {
            c.plano.ctx.moveTo(...en(0, r * 1.05));
            c.plano.ctx.lineTo(...en(dx * r, r * 0.6));
          }
          c.plano.ctx.strokeStyle = TINTA;
          c.plano.ctx.lineWidth = 1.6;
          c.plano.ctx.stroke();
        },
      });
  },
  cebolla(c) {
    for (let i = 0; i < 7; i++)
      c.hoja(vuelta(i, 7, 0.2), i % 2 ? 44 : 55, 3.6, '#9ba299', {
        z: 12,
        sube: i % 2 ? 1.02 : 1.3,
        cae: 0.3,
      });
    c.hoja(1.3, 62, 3.6, '#9ba299', { z: 12, sube: 1.54, cae: 0.05 });
  },
  maíz(c) {
    c.tallo(
      [
        [0, 0, 0],
        [1, 0, 40],
        [0, 0, 86],
      ],
      4.4,
      '#7b827b',
      -0.2,
    );
    for (const [a, z, l] of [
      [0.35, 12, 40],
      [3.5, 24, 42],
      [1.5, 36, 36],
      [4.9, 46, 38],
      [2.6, 58, 33],
      [0.1, 66, 30],
    ] as const)
      c.hoja(a, l, 5.2, '#868d85', { z, r: 1, sube: 1.05, cae: 1.9 });
    c.bola(7, 5, 42, 5.8, '#e6e1d6', { alta: 2.1 });
    c.parte(0.1, () => {
      for (const x of [-8, -3, 2.5, 8])
        c.plano.trazo(
          [
            [0, -84],
            [x * 0.5, -92],
            [x, -99],
          ],
          1.8,
          '#a39c8e',
        );
    });
  },
};

/** What is under the ground is seen whole and from the front, with its side in the shade. */
function gorda(p: Pincel, x: number, y: number, r: number, color: string, alta = 1): void {
  const aro = (cx: number, cy: number, q: number): P2[] =>
    Array.from({ length: 12 }, (_, i) => [
      cx + Math.cos((i / 12) * Math.PI * 2) * q * 1.03,
      cy + Math.sin((i / 12) * Math.PI * 2) * q * 1.03 * alta,
    ]);
  p.forma(aro(x, y, r), tono(color, -0.2));
  p.forma(aro(x - r * 0.13, y - r * 0.14 * alta, r * 0.8), color, 0);
  p.forma(aro(x - r * 0.36, y - r * 0.4 * alta, r * 0.3), tono(color, 0.6), 0);
}
const RAICES: Readonly<Record<string, (p: Pincel, corta: boolean) => void>> = {
  rábano(p) {
    p.trazo(
      [
        [0, 14],
        [1, 26],
        [-3, 40],
      ],
      2,
      '#8d8880',
    );
    gorda(p, 0, 4, 14, '#e2ded8');
  },
  lechuga: (p) => barbas(p, 5, 22, 18),
  zanahoria(p, corta) {
    const l = corta ? 52 : 150;
    p.forma(
      [
        [-9, -5],
        [0, -7],
        [9, -5],
        [8, l * 0.3],
        [4, l * 0.72],
        [0, l],
        [-1, l],
        [-4, l * 0.72],
        [-8, l * 0.3],
      ],
      '#c9c3ba',
    );
    p.forma(
      [
        [3, -4],
        [8.4, -4],
        [7.4, l * 0.3],
        [3.6, l * 0.72],
        [0.4, l * 0.97],
        [1.4, l * 0.6],
        [3, l * 0.3],
      ],
      '#a39c91',
      0,
    );
    p.forma(
      [
        [-6.6, -2],
        [-3.4, -3],
        [-3, l * 0.3],
        [-2, l * 0.66],
        [-3.6, l * 0.6],
        [-6.2, l * 0.3],
      ],
      '#ebe7df',
      0,
    );
    for (let i = 1; i < (corta ? 3 : 7); i++) {
      const y = (l / (corta ? 3.4 : 7.6)) * i,
        w = 7 * (1 - y / l);
      p.trazo(
        i % 2
          ? [
              [-w, y],
              [w * 0.2, y + 2],
            ]
          : [
              [w, y],
              [-w * 0.1, y + 2],
            ],
        1.2,
        '#8d8880',
      );
    }
  },
  papa(p) {
    const papas = [
      [-13, 19, 9],
      [9, 24, 11],
      [-3, 40, 9],
      [16, 43, 7],
    ] as const;
    for (const [x, y] of papas)
      p.trazo(
        [
          [0, 0],
          [x * 0.4, y * 0.5],
          [x, y],
        ],
        1.4,
        '#8d8880',
      );
    for (const [x, y, r] of papas) {
      gorda(p, x, y, r, '#c4bdb2', 0.84);
      p.trazo(
        [
          [x + 1, y + 1],
          [x + 3, y + 2],
        ],
        1.4,
        '#7f786d',
      );
    }
  },
  tomate: (p) => barbas(p, 5, 20, 14),
  cebolla(p) {
    barbas(p, 6, 18, 16);
    p.forma(
      [
        [-15, -2],
        [-9, -13],
        [0, -19],
        [9, -13],
        [15, -2],
        [9, 9],
        [0, 12],
        [-9, 9],
      ],
      '#b9b3a7',
    );
    p.forma(
      [
        [-13.4, -2],
        [-8.6, -11.4],
        [-1, -17],
        [5, -10],
        [9, -2],
        [4, 7],
        [-2, 9.6],
        [-8.6, 7],
      ],
      '#e2ddd3',
      0,
    );
    p.trazo(
      [
        [-6, 8],
        [-8, -4],
        [-1, -16],
      ],
      1.1,
      '#9a948a',
    );
    p.trazo(
      [
        [6, 8],
        [8, -4],
        [1, -16],
      ],
      1.1,
      '#8d877c',
    );
  },
  maíz: (p) => barbas(p, 6, 20, 18),
};
/** How wide the hole is through which each one comes out. */
export const BOCA: Readonly<Record<string, number>> = {
  rábano: 13.6,
  lechuga: 9,
  zanahoria: 9.6,
  papa: 6,
  tomate: 6,
  cebolla: 14.6,
  maíz: 7,
};
/** Part of the root is out of the ground. */
export const ASOMA: Readonly<Record<string, boolean>> = {
  rábano: true,
  cebolla: true,
  zanahoria: true,
};

export function pintarCopa(
  ctx: Ctx,
  tipo: string,
  sena: number,
  e: number,
  t: Tension,
  giro: number,
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const c = new Cincel(ctx, e, t, giro);
  COPAS[tipo]?.(c, sena);
  c.pintar();
}
export function pintarRaiz(ctx: Ctx, tipo: string, e: number, t: Tension, corta = false): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  RAICES[tipo]?.(new Pincel(ctx, e, t), corta);
}
export function pintarEntera(
  ctx: Ctx,
  tipo: string,
  sena: number,
  e: number,
  t: Tension,
  giro: number,
  corta = false,
): void {
  pintarRaiz(ctx, tipo, e, t, corta);
  pintarCopa(ctx, tipo, sena, e, t, giro);
}
export { SUELTA, azar };
