/* The wall of notes, with a drawing on each one. It is the second time of the garden. */
import { NOTAS, type Motor, type Suceso } from '../motor/motor';
import {
  VERSIONES_DE_LA_PARED,
  type NudoDeLosDibujos,
  type Nota,
} from '../motor/dibujos.versiones';
import type { Cuadro, PoseDeCuerpo } from './componer';
import { Juego, type Anotar, type Ctx, type Lugar } from './juego';
import { azar, limitar, suave } from './muelle';
import { pintarNudo, pintarSoga, type Punto } from './soga';

export const FILAS = 6;
const PARED: readonly Nota[] = [
  { noche: 2588, texto: 'Dormí bien.' },
  { noche: 2231, texto: 'Gracias.' },
  { noche: 2230, texto: 'Gracias.' },
  { noche: 2410, texto: 'Dejé leña.' },
  { noche: 2104, texto: 'Saqué agua.' },
];
const LLEGAN: readonly Nota[] = [
  { noche: 2602, texto: 'Me hice un té.' },
  { noche: 2617, texto: 'Perdón por el barro.' },
  { noche: 2640, texto: 'Se veía todo.' },
  { noche: 2655, texto: 'Volví a pasar.' },
  { noche: 2671, texto: 'Llovió.' },
];
const COSAS: Readonly<Record<NudoDeLosDibujos, string>> = {
  clavo: 'el clavo',
  texto: 'lo que dice',
  noche: 'la noche anotada en la esquina',
};
export const enLetras = (n: number): string => String(n).replace(/(\d)(\d{3})$/, '$1.$2');

/** Pencil drawings, around 40 px, with their middle at 0, 0. */
const TRAZOS: Readonly<Record<string, readonly (readonly (readonly [number, number])[])[]>> = {
  balde: [
    [
      [-14, -5],
      [-9, 17],
      [9, 17],
      [14, -5],
      [7, -2],
      [-7, -2],
      [-14, -5],
      [-7, -8],
      [7, -8],
      [14, -5],
    ],
    [
      [-14, -5],
      [-11, -14],
      [-5, -19],
      [0, -20],
      [5, -19],
      [11, -14],
      [14, -5],
    ],
  ],
  leño: [
    [
      [10, -7],
      [-15, -7],
      [-19, -3],
      [-19, 5],
      [-15, 9],
      [10, 9],
    ],
    [
      [10, -7],
      [15, -3],
      [16, 1],
      [15, 5],
      [10, 9],
      [5, 5],
      [4, 1],
      [5, -3],
      [10, -7],
    ],
    [
      [10, -1],
      [12, 1],
      [10, 3],
    ],
    [
      [-7, -7],
      [-4, -14],
      [1, -16],
    ],
    [
      [-13, 1],
      [-3, 1],
    ],
  ],
  flor: [
    [
      [0, 20],
      [1, 8],
      [0, 2],
    ],
    [
      [0, 12],
      [9, 6],
      [11, 10],
      [2, 14],
    ],
    [
      [0, -6],
      [-7, -16],
      [0, -19],
      [7, -16],
      [0, -6],
    ],
    [
      [0, -6],
      [12, -11],
      [15, -4],
      [9, 2],
      [0, -6],
    ],
    [
      [0, -6],
      [-12, -11],
      [-15, -4],
      [-9, 2],
      [0, -6],
    ],
    [
      [0, -6],
      [-4, 5],
      [4, 5],
      [0, -6],
    ],
  ],
  gato: [
    [
      [-13, -4],
      [-13, -18],
      [-5, -11],
      [5, -11],
      [13, -18],
      [13, -4],
      [10, 9],
      [0, 13],
      [-10, 9],
      [-13, -4],
    ],
    [
      [-6, -2],
      [-5, 1],
    ],
    [
      [6, -2],
      [5, 1],
    ],
    [
      [-3, 6],
      [0, 8],
      [3, 6],
    ],
    [
      [-20, 2],
      [-10, 4],
    ],
    [
      [20, 2],
      [10, 4],
    ],
  ],
  luna: [
    [
      [4, -18],
      [-5, -16],
      [-12, -9],
      [-14, 1],
      [-10, 11],
      [-2, 16],
      [8, 16],
      [14, 11],
      [5, 9],
      [-1, 3],
      [-3, -5],
      [-1, -13],
      [4, -18],
    ],
    [
      [12, -12],
      [12, -4],
    ],
    [
      [8, -8],
      [16, -8],
    ],
  ],
  taza: [
    [
      [-13, -5],
      [-10, 14],
      [7, 14],
      [10, -5],
      [-13, -5],
    ],
    [
      [10, -2],
      [18, 0],
      [16, 8],
      [8, 8],
    ],
    [
      [-5, -10],
      [-8, -15],
      [-4, -20],
    ],
    [
      [3, -10],
      [0, -15],
      [4, -20],
    ],
  ],
  zapato: [
    [
      [-14, -14],
      [-14, 10],
      [16, 10],
      [16, 2],
      [2, -2],
      [-2, -14],
      [-14, -14],
    ],
    [
      [-14, 10],
      [-14, 14],
      [16, 14],
      [16, 10],
    ],
    [
      [-1, -8],
      [5, -9],
    ],
    [
      [1, -3],
      [7, -5],
    ],
  ],
  estrella: [
    [
      [0, -19],
      [5, -5],
      [19, -5],
      [8, 4],
      [12, 18],
      [0, 9],
      [-12, 18],
      [-8, 4],
      [-19, -5],
      [-5, -5],
      [0, -19],
    ],
  ],
  casa: [
    [
      [-14, 16],
      [-14, -3],
      [0, -17],
      [14, -3],
      [14, 16],
      [-14, 16],
    ],
    [
      [-4, 16],
      [-4, 5],
      [4, 5],
      [4, 16],
    ],
    [
      [-19, 1],
      [0, -19],
      [19, 1],
    ],
  ],
  nube: [
    [
      [-17, 3],
      [-14, -8],
      [-3, -13],
      [9, -10],
      [17, -2],
      [14, 5],
      [-14, 6],
      [-17, 3],
    ],
    [
      [-8, 10],
      [-11, 18],
    ],
    [
      [0, 10],
      [-3, 18],
    ],
    [
      [8, 10],
      [5, 18],
    ],
  ],
};

export class Pared extends Juego<Nota, NudoDeLosDibujos> {
  protected alto = 64;
  private y0 = 14;
  protected hoja = 304;
  private ultima = -1;
  protected tocado: string | null = null;
  protected inicio: Punto = { x: 0, y: 0 };

  constructor(motor: Motor, lienzo: HTMLCanvasElement, anotar: Anotar) {
    super(
      motor,
      lienzo,
      (['clavo', 'texto', 'noche'] as const).map((nudo) => ({
        nudo,
        cosa: COSAS[nudo],
        ...VERSIONES_DE_LA_PARED[nudo],
      })),
      'notas',
      NOTAS,
      anotar,
      false,
    );
    this.base = this.lista = PARED;
  }

  override empezar(): void {
    super.empezar();
    this.hayLuna.set(true);
    this.avisarLugares();
  }

  protected deNuevo(): readonly Nota[] {
    return PARED;
  }

  protected sucesosDeLaNoche(): { sucesos: readonly Suceso<Nota>[]; crece: boolean } {
    const l = this.lista,
      libres = LLEGAN.filter((n) => !l.some((m) => m.noche === n.noche || m.texto === n.texto)),
      nueva = libres[this.intento % Math.max(1, libres.length)] ?? {
        noche: 2700 + this.intento,
        texto: 'Pasé.',
      },
      gracias = l.filter((n) => n.texto === 'Gracias.'),
      otras = l.filter((n) => n.texto !== 'Gracias.' && n.noche !== this.ultima),
      // Another one each time: what came out right by chance falls on the next.
      vuela =
        this.intento === 0
          ? otras.at(-1)
          : this.intento === 1 && gracias.length > 1
            ? gracias[0]
            : l.filter((n) => n.noche !== this.ultima)[Math.floor(Math.random() * (l.length - 1))],
      sucesos: Suceso<Nota>[] = [{ que: 'entra', dato: nueva, donde: 'adelante' }];
    if (vuela) {
      this.ultima = vuela.noche;
      sucesos.push({ que: 'sale', id: vuela.noche });
    }
    return { sucesos, crece: false };
  }
  protected amanecer(): void {
    /* Nobody says anything. */
  }

  // ---- the hand

  private yDe(lugar: number): number {
    return this.y0 + this.alto * (lugar + 0.5);
  }
  protected filaEn(p: Punto): number | null {
    const i = Math.floor((p.y - this.y0) / this.alto);
    return i >= 0 && i < FILAS && Math.abs(p.x - this.W / 2) < this.hoja / 2 + 24 ? i : null;
  }
  protected puedeTocar(p: Punto): boolean {
    const i = this.filaEn(p);
    return i !== null && !!this.fotoVisible()[i];
  }
  protected tocarFrente(p: Punto): boolean {
    const i = this.filaEn(p),
      q = i === null ? undefined : this.fotoVisible()[i];
    if (i === null || !q) return false;
    this.elegir(i);
    this.tocado = 'd' + q.id;
    this.inicio = p;
    const f = this.fisica(this.tocado);
    f.balanceo.v += p.x > this.W / 2 ? 1.6 : -1.6;
    this.anotar(this.esDeDia ? 'toca' : 'toca a oscuras');
    return true;
  }
  protected arrastrarFrente(p: Punto): void {
    if (this.tocado)
      this.fisica(this.tocado).balanceo.meta = limitar((p.y - this.inicio.y) / 240, -0.22, 0.22);
  }
  protected soltarFrente(): void {
    if (this.tocado) this.fisica(this.tocado).balanceo.meta = 0;
    this.tocado = null;
  }
  protected llegaElPulso(): void {
    const p = this.foto[this.elegido ?? 0];
    if (p) this.fisica(p.cuerpo).balanceo.v += 5;
  }

  protected colocarMundo(): void {
    this.alto = Math.min((this.altoDelDorso - 26) / FILAS, 84);
    this.y0 = (this.altoDelDorso - this.alto * FILAS) / 2;
    this.hoja = Math.min(this.W - 56, 440);
  }
  protected moverMundo(): boolean {
    return false;
  }

  // ---- the drawing

  protected centroDe(lugar: number): Punto {
    return { x: this.W / 2, y: this.yDe(lugar) };
  }
  private get xClavo(): number {
    return this.W / 2 - this.hoja / 2 - 4;
  }
  private get xDibujo(): number {
    return this.W / 2 + this.hoja / 2 - 98;
  }

  private pared(ctx: Ctx, tono: string): void {
    const { W, H } = this;
    ctx.fillStyle = tono;
    ctx.fillRect(-W, -60, W * 3, H + 120);
    ctx.strokeStyle = 'rgba(96,90,80,.14)';
    ctx.lineWidth = 2;
    for (let y = -20; y < H; y += 46) {
      ctx.beginPath();
      ctx.moveTo(-W, y);
      ctx.lineTo(W * 2, y);
      ctx.stroke();
    }
  }
  private clavo(ctx: Ctx, x: number, y: number, e: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e, e);
    ctx.beginPath();
    ctx.ellipse(1.5, 2.5, 6, 5, 0, 0, 7);
    ctx.fillStyle = 'rgba(40,36,30,.3)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, 7);
    ctx.fillStyle = '#7b7f82';
    ctx.fill();
    ctx.strokeStyle = '#3f4345';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-1.6, -1.8, 1.5, 0, 7);
    ctx.fillStyle = '#e3e5e6';
    ctx.fill();
    ctx.restore();
  }
  protected dibujo(ctx: Ctx, tipo: string, e: number): void {
    ctx.save();
    ctx.scale(e, e);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#26292b';
    ctx.lineWidth = 2.6;
    for (const t of TRAZOS[tipo] ?? []) {
      ctx.beginPath();
      t.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
  }
  private papel(ctx: Ctx, texto: string, noche: number): void {
    const w = this.hoja,
      h = this.alto - 11;
    ctx.fillStyle = 'rgba(50,46,40,.18)';
    ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    ctx.fillStyle = '#fbfaf5';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#8b877e';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#2f3234';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'italic 600 14.5px Georgia, serif';
    ctx.fillText(texto, -w / 2 + 20, 0, w - 160);
    ctx.textAlign = 'right';
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#5c5f61';
    ctx.fillText(enLetras(noche), w / 2 - 9, -h / 2 + 12);
  }

  protected pintarFrente(ctx: Ctx, cuadro: Cuadro): void {
    const { n } = this;
    this.pared(ctx, '#d8d4ca');
    const x = this.W / 2;
    for (const d of [...cuadro.datos].sort((a, b) => b.lugar - a.lugar)) {
      const f = this.fisicas.get('d' + d.id);
      ctx.save();
      ctx.globalAlpha = d.alfa;
      ctx.translate(this.xClavo, this.yDe(d.lugar) - d.alza);
      ctx.rotate((f?.balanceo.x ?? 0) * 0.35);
      ctx.translate(x - this.xClavo, 0);
      this.papel(ctx, d.nombre, d.id);
      ctx.restore();
    }
    for (let i = 0; i < FILAS; i++) this.clavo(ctx, this.xClavo + 9, this.yDe(i), 1);
    for (const p of cuadro.cuerpos) {
      const f = this.fisicas.get('d' + p.dato);
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.escala);
      ctx.translate(this.xClavo, this.yDe(p.lugar) - p.alza * 0.5);
      ctx.rotate((f?.balanceo.x ?? 0) * 0.35);
      ctx.translate(this.xDibujo - this.xClavo, 0);
      this.dibujo(ctx, p.tipo, Math.min(1.15, this.alto / 52) * p.escala);
      ctx.restore();
      this.sogaDeLaFila(ctx, p, cuadro, 0);
    }
    const s = cuadro.saliente;
    if (s) {
      ctx.save();
      ctx.globalAlpha = 1 - s.f ** 3;
      ctx.translate(x + s.f * this.W * 0.9, this.yDe(s.lugar) - Math.sin(s.f * 2.4) * 90);
      ctx.rotate(-0.5 * s.f + Math.sin(s.f * 9) * 0.12);
      this.papel(ctx, s.puesto.nombre, s.puesto.id);
      if (s.conCuerpo) {
        ctx.translate(this.xDibujo - x, 0);
        this.dibujo(ctx, s.puesto.tipo, Math.min(1.15, this.alto / 52));
      }
      ctx.restore();
    }
    if (n > 0.01) this.oscurecer(ctx, n);
    if (cuadro.viento > 0) this.viento(ctx, cuadro.viento);
    if (this.brilla > 0 && this.elegido !== null) {
      const p = cuadro.cuerpos.find((q) => Math.round(q.lugar) === this.elegido);
      if (p) this.sogaDeLaFila(ctx, p, cuadro, Math.min(1, this.brilla * 1.6));
    }
  }

  private viento(ctx: Ctx, cuanto: number): void {
    const { W } = this,
      t = this.avance * 9;
    ctx.save();
    ctx.strokeStyle = 'rgba(230,236,250,' + 0.75 * cuanto + ')';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const y = this.y0 + azar(i) * this.alto * FILAS,
        x = ((azar(i + 20) + t) % 1) * (W + 160) - 120,
        l = 40 + azar(i + 50) * 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + l * 0.4, y - 9, x + l * 0.6, y + 9, x + l, y - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private sogaDeLaFila(ctx: Ctx, p: PoseDeCuerpo, cuadro: Cuadro, brillo: number): void {
    if (this.vieneDeOtroNudo(cuadro, p)) return;
    const dato = cuadro.datos.find((d) => d.id === p.dato),
      y = this.yDe(p.lugar),
      yd = dato ? this.yDe(dato.lugar) - dato.alza : y,
      pie = { x: this.xDibujo, y: y + 17 },
      nudo = this.nudo(),
      derecha = this.W / 2 + this.hoja / 2;
    let a: Punto, medio: Punto, rx: number;
    if (nudo === 'clavo') {
      a = { x: this.xClavo + 9, y: this.yDe(Math.round(p.lugar)) + 4 };
      medio = { x: (pie.x + a.x) / 2, y: y + this.alto * 0.52 };
      rx = 5;
    } else if (nudo === 'texto') {
      a = { x: this.xClavo + 60, y: yd + 9 };
      medio = { x: (pie.x + a.x) / 2, y: y + this.alto * 0.44 };
      rx = 13;
    } else {
      a = { x: derecha - 24, y: yd - this.alto / 2 + 31 };
      medio = { x: pie.x + 44, y: y + 25 };
      rx = 13;
    }
    ctx.save();
    ctx.globalAlpha *= Math.min(1, p.escala) * (nudo === 'clavo' ? 1 : (dato?.alfa ?? 0));
    pintarSoga(ctx, [pie, medio, a], 3.4, brillo);
    pintarNudo(ctx, a, rx, 1, 2.4, brillo);
    ctx.restore();
  }

  // ---- the other side

  private get pisoD(): number {
    return Math.min(196 + Math.max(0, this.altoDelDorso - 432) * 0.5, this.altoDelDorso - 212);
  }
  protected baseDeLaSoga(): Punto {
    return { x: this.W / 2, y: this.pisoD + 44 };
  }
  protected anclasDelDorso(): { nudo: NudoDeLosDibujos; x: number; y: number; rx: number }[] {
    const x = this.W / 2,
      y = this.pisoD,
      d = 112 * limitar(this.W / 360, 1, 1.5);
    return [
      { nudo: 'clavo', x: x - d, y: y - 28, rx: 16 },
      { nudo: 'texto', x: x + d - 6, y: y - 74, rx: 46 },
      { nudo: 'noche', x: x + d - 6, y: y + 78, rx: 34 },
    ];
  }
  protected pintarDorso(ctx: Ctx, cuadro: Cuadro): void {
    const { W, pisoD: y } = this,
      lugar = this.elegido ?? 0;
    this.pared(ctx, '#e4dfd4');
    for (const p of cuadro.cuerpos) {
      const x = W / 2 + (p.lugar - lugar) * W;
      if (Math.abs(x - W / 2) > W * 0.8) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((this.fisicas.get(p.cuerpo)?.balanceo.x ?? 0) * 0.3);
      ctx.fillStyle = '#fbfaf5';
      ctx.strokeStyle = '#8b877e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(-46, -46, 92, 92);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha *= suave(Math.min(1, p.escala));
      this.dibujo(ctx, p.tipo, 1.75 * p.escala);
      ctx.restore();
    }
  }
  protected pintarAncla(ctx: Ctx, nudo: NudoDeLosDibujos, cuadro: Cuadro): void {
    const lugar = this.elegido ?? 0,
      d = [...cuadro.datos].sort(
        (a, b) => Math.abs(a.lugar - lugar) - Math.abs(b.lugar - lugar),
      )[0];
    if (nudo === 'clavo') return this.clavo(ctx, 0, 0, 3.4);
    if (!d) return;
    const [w, h] = nudo === 'texto' ? [112, 58] : [82, 50];
    ctx.fillStyle = '#fbfaf5';
    ctx.strokeStyle = '#8b877e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (nudo === 'texto') ctx.rect(-w / 2, -h / 2, w, h);
    else {
      // A corner of the paper, turned up.
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2, -h / 2);
      ctx.lineTo(w / 2, h / 2);
      ctx.lineTo(-w / 2 + 18, h / 2);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2f3234';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      nudo === 'texto' ? 'italic 600 16px Georgia, serif' : '700 16px system-ui, sans-serif';
    ctx.fillText(
      nudo === 'texto' ? d.nombre : enLetras(d.id),
      nudo === 'texto' ? 0 : 4,
      -15,
      w - 12,
    );
  }

  protected lugaresDelFrente(): readonly Lugar[] {
    return this.fotoDelDia().map((p, i) =>
      this.enPagina(
        'puesto',
        'Nota ' + (i + 1) + ': ' + p.nombre + ' Noche ' + enLetras(p.id) + '. Dibujo: ' + p.tipo,
        this.W / 2 - this.hoja / 2,
        this.yDe(i) - this.alto / 2,
        this.hoja,
        this.alto,
      ),
    );
  }
}
