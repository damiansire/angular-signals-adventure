/* The plants, in greys. Each one is told apart by its outline, and every point goes through the hand that stretches it. */
import { azar, limitar, suave } from './muelle';

/** What the hand and the wind do to the plant. In pixels, with the foot at 0, 0. */
export interface Tension {
  /** How far the point that is held went. */
  readonly tx: number;
  readonly ty: number;
  /** How high it is held. */
  readonly agarre: number;
  /** How much of the root is already out. */
  readonly raiz: number;
  readonly balanceo: number;
  readonly aplaste: number;
}
export const SUELTA: Tension = { tx: 0, ty: 0, agarre: 30, raiz: 0, balanceo: 0, aplaste: 0 };

type Ctx = CanvasRenderingContext2D;
export type P2 = readonly [number, number];
export const TINTA = '#43474a';

export class Pincel {
  constructor(
    readonly ctx: Ctx,
    private readonly s: number,
    private readonly t: Tension,
  ) {}

  en(x0: number, y0: number): P2 {
    const { t, s } = this,
      x = x0 * s * (1 + t.aplaste * 0.6),
      y = y0 * s * (1 - t.aplaste);
    if (y >= 0) return [x, y - t.raiz];
    const alto = -y,
      agarre = Math.max(t.agarre, 8),
      k = alto >= agarre ? 1 : suave(alto / agarre),
      estirado = Math.max(0, -t.ty - t.raiz),
      fino = 1 - limitar(estirado / 170, 0, 0.42) * Math.sin(Math.PI * Math.min(1, alto / agarre)),
      vuelo = alto * Math.sin(t.balanceo * (0.35 + alto / 80));
    return [x * fino + t.tx * k + vuelo, y - t.raiz * (1 - k) + t.ty * k];
  }

  /** A closed shape that goes smoothly near its points. */
  forma(puntos: readonly P2[], color: string, borde = 1.4): void {
    const { ctx } = this,
      q = puntos.map(([x, y]) => this.en(x, y)),
      n = q.length,
      medio = (i: number): P2 => [
        (q[i % n]![0] + q[(i + 1) % n]![0]) / 2,
        (q[i % n]![1] + q[(i + 1) % n]![1]) / 2,
      ];
    ctx.beginPath();
    ctx.moveTo(...medio(0));
    for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(...q[i % n]!, ...medio(i));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (borde) {
      ctx.strokeStyle = TINTA;
      ctx.lineWidth = borde;
      ctx.stroke();
    }
  }

  trazo(puntos: readonly P2[], ancho: number, color = TINTA): void {
    const { ctx } = this,
      q = puntos.map(([x, y]) => this.en(x, y));
    ctx.beginPath();
    ctx.moveTo(...q[0]!);
    for (let i = 1; i < q.length - 1; i++)
      ctx.quadraticCurveTo(...q[i]!, (q[i]![0] + q[i + 1]![0]) / 2, (q[i]![1] + q[i + 1]![1]) / 2);
    ctx.lineTo(...q.at(-1)!);
    ctx.strokeStyle = color;
    ctx.lineWidth = ancho * Math.max(0.55, this.s);
    ctx.stroke();
  }

  bola(x: number, y: number, r: number, color: string, achatada = 1): void {
    const puntos: P2[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      puntos.push([x + Math.cos(a) * r * 1.03, y + Math.sin(a) * r * 1.03 * achatada]);
    }
    this.forma(puntos, color);
  }

  /** A leaf that starts at `x, y` towards `rumbo` (0 is up) and bends. */
  hoja(
    x: number,
    y: number,
    rumbo: number,
    largo: number,
    ancho: number,
    color: string,
    o: { dobla?: number; picos?: number; cabo?: number } = {},
  ): void {
    const { dobla = 0.35 * Math.sign(rumbo || 1), picos = 0, cabo = 0 } = o,
      n = 12,
      izq: P2[] = [],
      der: P2[] = [],
      eje: P2[] = [];
    let a = rumbo,
      px = x,
      py = y;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        lleno = t < cabo ? 0.08 : Math.sin(Math.PI * Math.min(1, ((t - cabo) / (1 - cabo)) ** 0.8)),
        w = ancho * lleno * (picos ? 0.78 + 0.32 * Math.cos(t * Math.PI * 2 * picos) : 1) + 0.6;
      eje.push([px, py]);
      izq.push([px - Math.cos(a) * w, py - Math.sin(a) * w]);
      der.push([px + Math.cos(a) * w, py + Math.sin(a) * w]);
      a += dobla / n;
      px += (Math.sin(a) * largo) / n;
      py -= (Math.cos(a) * largo) / n;
    }
    this.forma([...izq, ...der.reverse()], color, 1.2);
    this.trazo([eje[0]!, eje[4]!, eje[8]!, eje[11]!], 1, 'rgba(50,54,56,.5)');
  }
}

export const barbas = (p: Pincel, n: number, largo: number, ancho: number): void => {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * ancho;
    p.trazo(
      [
        [x * 0.5, -2],
        [x * 1.2, largo * 0.5],
        [x * 1.1 + (i % 2 ? 3 : -3), largo * (0.75 + azar(i + 3) * 0.3)],
      ],
      1.3,
      '#8d8880',
    );
  }
};

export function caracol(p: Pincel, x: number, y: number): void {
  p.trazo(
    [
      [x - 9, y + 5],
      [x, y + 6],
      [x + 10, y + 5],
      [x + 13, y - 1],
    ],
    4,
    '#5a5e60',
  );
  p.trazo(
    [
      [x + 12, y],
      [x + 14, y - 5],
      [x + 16, y - 8],
    ],
    1.2,
  );
  p.bola(x, y, 7, '#f1efe9');
  p.trazo(
    [
      [x + 3, y + 2],
      [x - 3, y + 3],
      [x - 3, y - 3],
      [x + 2, y - 2],
      [x, y + 1],
    ],
    1.2,
  );
}

const RAIZ = '#cfcac2';

/** Each one, at its full size, around 60 px high. The root goes down from 0. */
const DIBUJOS: Readonly<Record<string, (p: Pincel, sena: number, raizCorta: boolean) => void>> = {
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
    const c = '#7b837d';
    p.hoja(-2, -5, -0.95, 30, 8, c, { picos: 2.5, cabo: 0.25 });
    p.hoja(2, -5, 1, 28, 8, c, { picos: 2.5, cabo: 0.25 });
    p.hoja(-1, -6, -0.4, 45, 9, c, { picos: 3, cabo: 0.25 });
    p.hoja(1, -6, 0.48, 42, 9, c, { picos: 3, cabo: 0.25 });
    p.hoja(0, -6, 0.04, 50, 9, c, { picos: 3, cabo: 0.25 });
    p.bola(0, 4, 14, '#e9e6e1');
    p.trazo(
      [
        [-8, 0],
        [-5, -5],
        [0, -7],
      ],
      2,
      '#ffffff',
    );
  },
  lechuga(p, sena) {
    barbas(p, 5, 22, 18);
    const c = '#b3bab0',
      espigada = sena % 2 === 1;
    if (espigada) {
      p.trazo(
        [
          [0, -20],
          [1, -46],
          [-1, -66],
        ],
        4,
        '#8f968c',
      );
      p.hoja(0, -40, -0.9, 14, 4, c);
      p.hoja(0, -48, 0.9, 13, 4, c);
      for (const [x, y] of [
        [-6, -66],
        [5, -68],
        [-1, -74],
      ] as const)
        p.bola(x, y, 4.6, '#fbfaf6');
    }
    p.hoja(-4, -1, -1.35, 31, 13, c, { picos: 4 });
    p.hoja(4, -1, 1.35, 31, 13, c, { picos: 4 });
    p.hoja(-3, -2, -0.72, 33, 14, '#c0c7bd', { picos: 4 });
    p.hoja(3, -2, 0.72, 33, 14, '#c0c7bd', { picos: 4 });
    p.bola(0, -16, 16, '#d3d9d0', 0.94);
    p.trazo(
      [
        [-11, -14],
        [-3, -26],
        [9, -20],
      ],
      1.2,
      '#8b9289',
    );
    p.trazo(
      [
        [-7, -7],
        [2, -17],
        [12, -11],
      ],
      1.2,
      '#8b9289',
    );
    if (!espigada && sena) caracol(p, 5, -35);
  },
  zanahoria(p, _sena, raizCorta) {
    const l = raizCorta ? 52 : 150,
      c = '#666d68';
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
      RAIZ,
    );
    for (let i = 1; i < (raizCorta ? 3 : 7); i++) {
      const y = (l / (raizCorta ? 3.4 : 7.6)) * i,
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
    for (const [r, h] of [
      [-0.62, 42],
      [-0.3, 54],
      [0, 60],
      [0.32, 53],
      [0.64, 41],
    ] as const) {
      const punta = (t: number): P2 => [
        Math.sin(r * (0.6 + 0.7 * t)) * h * t,
        -5 - Math.cos(r) * h * t,
      ];
      p.trazo([punta(0), punta(0.35), punta(0.7), punta(1)], 1.8, c);
      for (let t = 0.35; t <= 1; t += 0.13) {
        const [x, y] = punta(t),
          w = 9 * (1.25 - t);
        p.trazo(
          [
            [x - w, y - w * 0.8],
            [x, y],
          ],
          1.5,
          c,
        );
        p.trazo(
          [
            [x + w, y - w * 0.8],
            [x, y],
          ],
          1.5,
          c,
        );
      }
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
      p.bola(x, y, r, '#c4bdb2', 0.84);
      p.trazo(
        [
          [x - 2, y - 1],
          [x, y],
        ],
        1.4,
        '#7f786d',
      );
    }
    p.trazo(
      [
        [0, 0],
        [-4, -16],
        [-10, -30],
      ],
      2.4,
    );
    p.trazo(
      [
        [0, 0],
        [3, -18],
        [7, -36],
      ],
      2.4,
    );
    const c = '#8f958d';
    for (const [x, y, r, l] of [
      [-4, -8, -1.3, 20],
      [3, -8, 1.3, 20],
      [-8, -20, -0.9, 21],
      [6, -22, 0.95, 21],
      [-9, -28, -0.15, 19],
      [7, -32, 0.25, 19],
      [0, -20, 0, 22],
    ] as const)
      p.hoja(x, y, r, l, 9, c);
    p.bola(-1, -44, 4.5, '#fbfaf6');
    p.bola(-1, -44, 1.5, '#8d8880');
  },
  tomate(p) {
    barbas(p, 5, 20, 14);
    p.trazo(
      [
        [0, 0],
        [3, -26],
        [-2, -50],
        [1, -76],
      ],
      3,
      '#5c625e',
    );
    const c = '#767d77';
    for (const [x, y, r, l] of [
      [1, -16, 1.15, 24],
      [1, -30, -1.1, 25],
      [-1, -46, 1.05, 23],
      [-1, -58, -0.95, 21],
      [1, -70, 0.7, 17],
      [0, -72, -0.35, 16],
    ] as const)
      p.hoja(x, y, r, l, 6.5, c, { picos: 3 });
    for (const [x, y, r] of [
      [-11, -20, 8.5],
      [13, -38, 8.5],
      [-9, -46, 7],
    ] as const) {
      p.bola(x, y, r, '#e4e0da');
      p.trazo(
        [
          [x - 3, y - r + 1],
          [x, y - r - 2],
          [x + 3, y - r + 1],
        ],
        1.8,
      );
    }
  },
  cebolla(p) {
    barbas(p, 6, 18, 16);
    const c = '#9ba299';
    for (const [r, l] of [
      [-0.55, 40],
      [-0.24, 54],
      [0.03, 62],
      [0.3, 52],
      [0.6, 38],
    ] as const)
      p.hoja(0, -14, r, l, 3.2, c, { dobla: r * 0.3 });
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
      '#e2ddd3',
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
      '#9a948a',
    );
  },
  maíz(p) {
    barbas(p, 6, 20, 18);
    p.trazo(
      [
        [0, 0],
        [1, -40],
        [0, -84],
      ],
      4.4,
      '#6b726c',
    );
    const c = '#868d85';
    p.hoja(0, -12, -0.75, 40, 5, c, { dobla: -1.5 });
    p.hoja(0, -26, 0.75, 42, 5, c, { dobla: 1.5 });
    p.hoja(0, -46, -0.6, 38, 4.6, c, { dobla: -1.5 });
    p.hoja(0, -62, 0.6, 32, 4, c, { dobla: 1.4 });
    p.bola(9, -40, 5.6, '#e6e1d6', 2.1);
    p.trazo(
      [
        [9, -52],
        [12, -58],
        [10, -62],
      ],
      1.6,
      '#8d8880',
    );
    for (const x of [-7, -2.5, 2.5, 7])
      p.trazo(
        [
          [0, -82],
          [x * 0.7, -90],
          [x, -97],
        ],
        1.8,
        '#a29c90',
      );
  },
};

export const ESCALA_POR_TAMANO = (t: number): number =>
  t <= 1 ? 0.38 + 0.36 * t : t <= 2 ? 0.74 + 0.14 * (t - 1) : 0.88 + 0.12 * (t - 2);

/** How high it is, at its full size. */
export const ALTO: Readonly<Record<string, number>> = {
  rábano: 56,
  lechuga: 48,
  zanahoria: 64,
  papa: 50,
  tomate: 86,
  cebolla: 76,
  maíz: 98,
};
/** How much finger it takes, and how much of the root lets go before it comes out. */
export const AGUANTE: Readonly<Record<string, { readonly dedo: number; readonly cede: number }>> = {
  rábano: { dedo: 92, cede: 5 },
  lechuga: { dedo: 116, cede: 9 },
  // It never finishes coming out.
  zanahoria: { dedo: 188, cede: 112 },
  papa: { dedo: 128, cede: 16 },
  tomate: { dedo: 104, cede: 6 },
  cebolla: { dedo: 98, cede: 10 },
  maíz: { dedo: 134, cede: 7 },
};

export function pintarPlanta(
  ctx: Ctx,
  tipo: string,
  sena: number,
  escala: number,
  tension: Tension = SUELTA,
  raizCorta = false,
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  DIBUJOS[tipo]?.(new Pincel(ctx, escala, tension), sena, raizCorta);
}
