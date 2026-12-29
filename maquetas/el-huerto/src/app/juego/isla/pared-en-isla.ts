/*
 * The wall of notes on its island, in 2.5D. It is the same game as the flat one: here it only changes from where it is
 * looked at. Every note stands a bit away from the wall and its drawing a bit more, so their shadows tell them apart.
 * Nobody goes behind a wall: to see the knot, the camera comes near and looks at it from the other side.
 */
import type { Cuadro, PoseDeCuerpo, PoseDeDato } from '../componer';
import type { Ctx, Lugar } from '../juego';
import { azar, limitar, mezclar, suave, tramo } from '../muelle';
import { FILAS, Pared, enLetras } from '../pared';
import { pintarNudo, pintarSoga, type Punto } from '../soga';
import type { NudoDeLosDibujos } from '../../motor/dibujos.versiones';
import { Camara, K, tabla } from './camara';
import { Capa } from './capa';
import {
  lugarEnLaOrbita,
  orbitaPara,
  pintarCielo,
  pintarLunaDelante,
  pintarLunaDetras,
} from './cielo';
import { tono } from './plantas';
import { camino, contorno, pintarPasto, pintarRisco, type Forma } from './suelo';

/** From which side it is seen: from the front, and from near. */
const FRENTE = 0.26,
  CERCA = -0.36,
  /** How thick the wall is, and where the first row starts, over the ground. */
  GRUESO = 18,
  ZOCALO = 20,
  /** How far from the wall each thing is. */
  HOJA = 6,
  CARTON = 19,
  CLAVO = 13,
  MADERA = '#cbc5b8';

interface Cosa {
  readonly d: number;
  readonly pinta: () => void;
}
/** Where things are along the wall. The middle is 0. */
interface Trazado {
  /** The two ends of the paper, and how high it is. */
  readonly a: number;
  readonly b: number;
  readonly hoja: number;
  readonly clavo: number;
  /** The strip with what it says: its middle, how long it is and how high over the middle of the row. */
  readonly texto: number;
  readonly tira: number;
  readonly altoDelTexto: number;
  readonly letra: number;
  readonly dibujo: number;
  readonly carton: number;
  readonly bajo: number;
  /** The corner with the night. */
  readonly esquina: number;
  readonly altoDeLaEsquina: number;
  readonly numero: number;
}
interface Vista {
  readonly g: number;
  readonly abre: number;
  readonly cam: Camara;
  /** Seen from near, the rows go away from the one that was chosen. */
  readonly alto: (z: number) => number;
  readonly t: Trazado;
}
interface Luz {
  readonly du: number;
  readonly dz: number;
  readonly alfa: number;
}
/** A paper, or a piece of cardboard, opened like a door from the nail. */
interface Abierta {
  readonly giro: number;
  readonly z: number;
  readonly fuera: number;
}

interface Hoja {
  readonly d: PoseDeDato;
  readonly o: Abierta;
}
interface Carton {
  readonly p: PoseDeCuerpo;
  readonly giro: number;
  readonly u: number;
  readonly z: number;
  readonly fuera: number;
}

export class ParedEnIsla extends Pared {
  protected override readonly duraElGiro: number = 0.75;
  protected override readonly ladeo: number = Math.atan(Math.tan(CERCA) * K);
  private largo = 296;
  private cerca = 2.1;
  private forma: Forma = { a: 160, atras: 44, frente: 84 };
  private orilla: Punto[] = [];
  private fija = new Camara(FRENTE, 1, { x: 0, y: 0, z: 0 }, { x: 184, y: 382 });
  private vista: Vista | null = null;
  private readonly capa = new Capa();
  private frente: Trazado | null = null;
  private junto: Trazado | null = null;

  // ---- where things are

  private zDe(lugar: number): number {
    return ZOCALO + (FILAS - 0.5 - lugar) * this.alto;
  }
  private get cima(): number {
    return ZOCALO + FILAS * this.alto + 8;
  }
  /** The middle of what is seen from near: between the border and the code. */
  private get yCerca(): number {
    return (this.altoDelDorso - (82 * limitar(this.s, 1, 1.55)) / this.s) * 0.5;
  }

  protected override colocarMundo(): void {
    const { W, H } = this;
    this.hoja = Math.min(W - 98, 440);
    this.largo = this.hoja + 34;
    const sube = (this.largo / 2) * Math.sin(FRENTE) * K,
      piso = H - 258;
    this.alto = limitar((piso - sube - ZOCALO - 48) / FILAS, 44, 64);
    this.fija = new Camara(FRENTE, 1, { x: 0, y: 0, z: 0 }, { x: W / 2 + 4, y: piso });
    this.cerca = (114 * limitar(W / 360, 1, 1.2)) / this.alto;
    this.forma = {
      a: this.largo / 2 + mezclar(12, 60, tramo(W, 360, 900)),
      atras: mezclar(40, 64, tramo(W, 360, 900)),
      frente: 84,
    };
    this.orilla = contorno(this.forma);
    this.capa.olvidar();

    const h = this.hoja / 2,
      d = limitar(W / 360, 1, 1.5),
      u = (px: number): number => px / this.cerca / Math.cos(CERCA),
      z = (px: number): number => px / this.cerca;
    this.frente = {
      a: -h,
      b: h,
      hoja: this.alto - 8,
      clavo: -h + 9,
      texto: -h + 24 + (this.hoja - 132) / 2,
      tira: this.hoja - 132,
      altoDelTexto: 0,
      letra: 14.5,
      dibujo: h - 82,
      carton: this.alto - 10,
      bajo: 0,
      esquina: h - 25,
      altoDeLaEsquina: this.alto / 2 - 15,
      numero: 11.5,
    };
    this.junto = {
      a: u(-149 * d),
      b: u(152 * d),
      hoja: this.alto - 8,
      clavo: u(-134 * d),
      texto: u(-60 * d),
      tira: u(112),
      altoDelTexto: z(12),
      letra: z(16.5),
      dibujo: u(42 * d),
      carton: z(86),
      bajo: z(-6),
      esquina: u(116 * d),
      altoDeLaEsquina: z(25),
      numero: z(16),
    };
  }
  protected override colocarArco(): void {
    Object.assign(this.arco, orbitaPara(this.W, this.H));
  }

  private mirarDesde(g: number): Vista {
    const abre = suave(tramo(g, 0, 1)),
      // The camera goes a bit with the moon.
      vaiven = this.calma ? 0 : 0.085 * Math.sin(2 * Math.PI * this.luna) * (1 - g),
      z0 = this.zDe(this.elegido ?? 0),
      aparta = mezclar(1, 1.75, abre),
      f = this.frente!,
      j = this.junto!,
      de = this.fija.en(0, 0, z0);
    return {
      g,
      abre,
      cam: new Camara(
        mezclar(FRENTE, CERCA, g) + vaiven,
        mezclar(1, this.cerca, g),
        { x: 0, y: 0, z: z0 },
        { x: mezclar(de.x, this.W / 2, g), y: mezclar(de.y, this.yCerca, g) },
      ),
      alto: (z) => z0 + (z - z0) * aparta,
      t:
        g === 0
          ? f
          : (Object.fromEntries(
              Object.entries(f).map(([k, v]) => [
                k,
                mezclar(v as number, j[k as keyof Trazado], abre),
              ]),
            ) as unknown as Trazado),
    };
  }
  /** A point of the wall: along it, up, and out of it. */
  private en({ cam }: Vista, u: number, z: number, fuera = 0): Punto {
    return cam.en(u, fuera, z);
  }
  private zEn(v: Vista, lugar: number): number {
    return v.alto(this.zDe(lugar));
  }

  // ---- the hand

  protected override centroDe(lugar: number): Punto {
    return this.fija.en(0, 0, this.zDe(lugar));
  }
  protected override filaEn(p: Punto): number | null {
    const c = this.fija,
      u = (p.x - c.c.x + HOJA * c.sin) / c.cos,
      z = c.c.y - p.y + (u * c.sin + HOJA * c.cos) * K,
      i = Math.floor(FILAS - (z - ZOCALO) / this.alto);
    return i >= 0 && i < FILAS && Math.abs(u) < this.hoja / 2 + 16 ? i : null;
  }
  /** It comes away from the wall, and when it is let go it slaps against it. */
  protected override arrastrarFrente(p: Punto): void {
    if (!this.tocado) return;
    const lejos = Math.hypot(p.x - this.inicio.x, p.y - this.inicio.y);
    this.fisica(this.tocado).balanceo.meta = 0.4 * (1 - Math.exp(-lejos / 90));
  }
  protected override lugaresDelFrente(): readonly Lugar[] {
    const w = this.hoja * Math.cos(FRENTE),
      h = this.alto - 4;
    return this.fotoDelDia().map((p, i) => {
      const c = this.fija.en(0, HOJA, this.zDe(i));
      return this.enPagina(
        'puesto',
        'Nota ' + (i + 1) + ': ' + p.nombre + ' Noche ' + enLetras(p.id) + '. Dibujo: ' + p.tipo,
        c.x - w / 2,
        c.y - h / 2,
        w,
        h,
        Math.atan(Math.tan(FRENTE) * K),
      );
    });
  }

  // ---- the moon

  protected override lugarDeLaLuna(): Punto {
    return lugarEnLaOrbita(this.astro());
  }
  protected override pintarLuna(ctx: Ctx): void {
    if (this.hayLuna()) pintarLunaDelante(ctx, this.astro());
  }
  private luces(): Luz[] {
    const m = 2 * limitar(this.luna, 0, 1) - 1,
      hondo = Math.sqrt(1 - m * m);
    return [
      { du: 0.5, dz: -0.62, alfa: 0.2 * (1 - this.n) },
      // The moon goes by below, on our side: the shadows go up, and away from it.
      { du: -m * 1.15, dz: 0.12 + 0.55 * hondo, alfa: 0.4 * this.n },
    ].filter((l) => l.alfa > 0.015);
  }

  // ---- the drawing

  protected override pintarMundo(ctx: Ctx, cuadro: Cuadro): void {
    const g = suave(this.haciaElNudo),
      // With reduced motion the camera does not travel: it is on one side or on the other.
      v = (this.vista = this.mirarDesde(this.calma ? (g < 0.5 ? 0 : 1) : g));
    pintarCielo(ctx, this.W, this.H, this.n, v.cam.giro - FRENTE);
    if (this.hayLuna()) pintarLunaDetras(ctx, this.astro());
    this.tierra(ctx, v);
    this.muro(ctx, v);
    this.notas(ctx, cuadro, v);
    if (v.g === 1) this.pintarLoAtado(ctx, cuadro);
    if (this.n > 0.01) this.oscurecer(ctx, this.n * 0.86);
    if (v.g === 0) {
      if (cuadro.viento > 0) this.soplar(ctx, cuadro.viento, v);
      if (this.brilla > 0 && this.elegido !== null) {
        const p = cuadro.cuerpos.find((q) => Math.round(q.lugar) === this.elegido);
        if (p) this.cuerda(ctx, p, cuadro, v, Math.min(1, this.brilla * 1.6));
      }
    }
    if (this.calma && g > 0 && g < 1) {
      ctx.fillStyle = 'rgba(201,197,188,' + (1 - Math.abs(2 * g - 1)) + ')';
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  private tierra(ctx: Ctx, v: Vista): void {
    const deFrente = v.g === 0,
      { W, H, fino, orilla } = this,
      // From near the rows are further apart, and the ground goes down with them.
      cam = deFrente
        ? this.fija
        : new Camara(v.cam.giro, v.cam.zoom, { x: 0, y: 0, z: v.cam.o.z - v.alto(0) }, v.cam.c),
      hondo = (42 + this.forma.a * 0.16) * cam.zoom,
      borde = orilla.map((p) => cam.en(p.x, p.y));
    if (Math.min(...borde.map((p) => p.y)) > H) return;
    this.capa.poner(
      ctx,
      {
        clave: [cam.giro, cam.zoom, cam.c.x, cam.c.y, cam.o.z, W, H, fino].join(),
        cam,
        vista: deFrente ? v.cam : cam,
        quieta: deFrente,
        borde,
        hondo,
        W,
        H,
        fino,
      },
      (c) => {
        pintarRisco(c, orilla, cam, hondo);
        pintarPasto(
          c,
          orilla,
          cam,
          (p) => p,
          this.forma,
          (x, y) => y > 14 || y < -GRUESO - 6 || Math.abs(x) > this.largo / 2 + 8,
        );
      },
    );
  }

  /** A box against the wall, by the sides that are seen from here. */
  private caja(
    ctx: Ctx,
    v: Vista,
    [x0, x1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    [z0, z1]: readonly [number, number],
    color: string,
    frente = true,
  ): void {
    const { cam } = v,
      a = v.alto(z0),
      b = v.alto(z1),
      cara = (f: number, ...puntos: readonly [number, number, number][]): void => {
        const c = camino(puntos.map(([x, y, z]) => cam.en(x, y, z)));
        ctx.fillStyle = tono(color, f);
        ctx.fill(c);
        ctx.stroke(c);
      },
      x = cam.sin > 0 ? x1 : x0;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#6a6458';
    cara(cam.sin > 0 ? -0.34 : -0.1, [x, y0, a], [x, y1, a], [x, y1, b], [x, y0, b]);
    cara(0.3, [x0, y0, b], [x1, y0, b], [x1, y1, b], [x0, y1, b]);
    if (frente) cara(0, [x0, y1, a], [x1, y1, a], [x1, y1, b], [x0, y1, b]);
  }

  private muro(ctx: Ctx, v: Vista): void {
    const { largo, cima, forma } = this,
      { cam } = v,
      m = largo / 2,
      suelo = v.alto(0),
      en = (x: number, y: number): Punto => cam.en(x, y, suelo);
    ctx.save();
    ctx.clip(camino(this.orilla.map((p) => en(p.x, p.y))));
    const dia = 0.17 * (1 - this.n);
    if (dia > 0.01) {
      ctx.fillStyle = 'rgba(44,41,36,' + dia + ')';
      ctx.fill(
        camino([
          en(-m, -GRUESO),
          en(m, 0),
          en(m + forma.a, -forma.a * 0.7),
          en(-m + forma.a, -forma.a * 0.7),
        ]),
      );
    }
    ctx.fillStyle = 'rgba(44,41,36,.2)';
    ctx.fill(camino([en(-m - 5, 2), en(m + 5, 2), en(m + 8, 15), en(-m - 2, 15)]));
    ctx.restore();

    this.caja(ctx, v, [-m, m], [-GRUESO, 0], [0, cima], MADERA, false);
    const p = this.en(v, 0, v.alto(cima)),
      t = tabla(cam.giro),
      estira = (v.alto(cima) - v.alto(0)) / cima;
    ctx.save();
    ctx.transform(t.a * cam.zoom, t.b * cam.zoom, 0, estira * cam.zoom, p.x, p.y);
    // The big picture is only for when the camera is there: on the way nobody sees the grain.
    this.estampas.poner(
      ctx,
      'muro ' + largo + ' ' + cima.toFixed(1),
      [-m - 1, -1, largo + 2, cima + 2],
      this.fino * (v.g < 1 ? 1 : Math.min(2, this.cerca)),
      (c) => this.tablas(c),
    );
    ctx.restore();
    this.caja(ctx, v, [-m - 3, m + 3], [-GRUESO - 2, 6], [0, 11], '#9b9486');
    for (const x of [-m, m - 9]) this.caja(ctx, v, [x, x + 9], [0, 4], [11, cima], '#b6afa1');
    // The eave, and its shadow.
    const alero = (z: number, y: number): Punto[] => [
        cam.en(-m, y, v.alto(z)),
        cam.en(m, y, v.alto(z)),
      ],
      [a, b] = alero(cima, 0),
      [c, d] = alero(cima - 13, 0);
    ctx.fillStyle = 'rgba(44,41,36,.2)';
    ctx.fill(camino([a!, b!, d!, c!]));
    this.caja(ctx, v, [-m - 7, m + 7], [-GRUESO - 4, 13], [cima, cima + 6], '#aea798');
  }

  /** The boards, seen straight on: what comes later leans them. */
  private tablas(ctx: Ctx): void {
    const { largo, cima } = this,
      n = 8,
      h = cima / n;
    for (let i = 0; i < n; i++) {
      const y = i * h,
        corte = -largo / 2 + largo * (0.2 + 0.6 * azar(i * 3 + 2));
      for (const [x, w, k] of [
        [-largo / 2, corte + largo / 2, 0],
        [corte, largo / 2 - corte, 1],
      ] as const) {
        ctx.fillStyle = tono(MADERA, (azar(i * 7 + k * 3) - 0.5) * 0.22);
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(96,88,76,.2)';
        ctx.lineWidth = 1;
        for (let r = 0; r < 3; r++) {
          const yr = y + h * (0.24 + 0.26 * r + 0.1 * azar(i * 5 + r + k * 11)),
            x0 = x + w * 0.08 + w * 0.4 * azar(i + r * 9 + k);
          ctx.beginPath();
          ctx.moveTo(x0, yr);
          ctx.quadraticCurveTo(x0 + w * 0.22, yr + 2.4, x0 + w * 0.42, yr);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(82,75,64,.6)';
        for (const xc of [x + 6, x + w - 6])
          for (const yc of [y + 9, y + h - 9]) {
            ctx.beginPath();
            ctx.arc(xc, yc, 1.5, 0, 7);
            ctx.fill();
          }
      }
      ctx.fillStyle = 'rgba(255,253,246,.5)';
      ctx.fillRect(-largo / 2, y + 0.8, largo, 1.2);
      ctx.fillStyle = 'rgba(78,71,60,.62)';
      ctx.fillRect(-largo / 2, y - 0.7, largo, 1.5);
      ctx.fillRect(corte - 0.6, y, 1.2, h);
    }
    const sombra = ctx.createLinearGradient(0, cima * 0.55, 0, cima);
    sombra.addColorStop(0, 'rgba(60,54,46,0)');
    sombra.addColorStop(1, 'rgba(60,54,46,.2)');
    ctx.fillStyle = sombra;
    ctx.fillRect(-largo / 2, 0, largo, cima);
  }

  // ---- the notes

  /** How much a note is open, and how far from the wall it is. */
  private abierta(v: Vista, d: PoseDeDato, viento: number): Abierta {
    const x = this.fisicas.get('d' + d.id)?.balanceo.x ?? 0,
      flamea = viento * (0.1 + 0.07 * Math.sin(this.avance * 170 + d.lugar * 1.7));
    return {
      // It cannot go through the wall: it bounces.
      giro: Math.min(0.6, Math.abs(x) + (this.calma ? 0 : flamea)),
      z: this.zEn(v, d.lugar) + d.alza * 0.35,
      fuera: Math.max(3, HOJA + d.alza * 1.5),
    };
  }

  private notas(ctx: Ctx, cuadro: Cuadro, v: Vista): void {
    const { t } = v,
      elegido = this.elegido ?? 0,
      seVe = (lugar: number): boolean =>
        Math.abs(this.en(v, 0, this.zEn(v, lugar)).y - this.H * 0.4) < this.H * 0.75,
      datos = cuadro.datos
        .filter((d) => seVe(d.lugar))
        .map((d): Hoja => ({ d, o: this.abierta(v, d, cuadro.viento) })),
      cuerpos = cuadro.cuerpos
        .filter((p) => seVe(p.lugar))
        .map((p): Carton => {
          // It is stuck to nobody, but the paper that is behind pushes it.
          const o = datos.find(({ d }) => Math.abs(d.lugar - p.lugar) < 0.5)?.o,
            giro = (o?.giro ?? 0) + Math.abs(this.fisicas.get(p.cuerpo)?.balanceo.x ?? 0) * 0.3,
            brazo = t.dibujo - t.clavo;
          return {
            p,
            giro,
            u: t.clavo + brazo * Math.cos(o?.giro ?? 0),
            z: this.zEn(v, p.lugar) + t.bajo + p.alza * 0.3,
            fuera: CARTON + p.alza * 1.4 + brazo * Math.sin(o?.giro ?? 0),
          };
        }),
      luces = this.luces();
    // From near, the other rows stay behind a veil: there is only one to look at.
    if (v.abre > 0.01) {
      const lejos = ({ lugar }: { lugar: number }): boolean => Math.abs(lugar - elegido) >= 0.5,
        otros = {
          datos: datos.filter((q) => lejos(q.d)),
          cuerpos: cuerpos.filter((q) => lejos(q.p)),
        };
      this.tanda(ctx, cuadro, v, otros.datos, otros.cuerpos, luces, (i) => i !== elegido);
      ctx.fillStyle = 'rgba(222,218,208,' + 0.66 * v.abre + ')';
      ctx.fillRect(0, 0, this.W, this.H);
      this.tanda(
        ctx,
        cuadro,
        v,
        datos.filter((q) => !lejos(q.d)),
        cuerpos.filter((q) => !lejos(q.p)),
        luces,
        (i) => i === elegido,
      );
    } else this.tanda(ctx, cuadro, v, datos, cuerpos, luces, () => true);
    if (cuadro.saliente) this.seVuela(ctx, v, cuadro.saliente);
  }

  private tanda(
    ctx: Ctx,
    cuadro: Cuadro,
    v: Vista,
    datos: readonly Hoja[],
    cuerpos: readonly Carton[],
    luces: readonly Luz[],
    clavos: (lugar: number) => boolean,
  ): void {
    const { cam, t, g } = v,
      cosas: Cosa[] = [],
      elegido = this.elegido ?? 0,
      suyo = this.nombreElegido(cuadro),
      hondoDe = (o: Abierta): number => o.fuera + Math.sin(o.giro) * (t.b - t.clavo) * 0.6;

    ctx.save();
    ctx.clip(
      camino(
        [
          [-this.largo / 2, 0],
          [this.largo / 2, 0],
          [this.largo / 2, this.cima],
          [-this.largo / 2, this.cima],
        ].map(([u, z]) => this.en(v, u!, v.alto(z!))),
      ),
    );
    for (const l of luces) {
      ctx.fillStyle = 'rgba(38,35,31,' + l.alfa + ')';
      for (const { d, o } of datos) {
        ctx.globalAlpha = d.alfa;
        const fin = t.b - t.clavo,
          punta = (u: number, z: number): Punto => {
            const lejos = o.fuera + Math.max(0, u) * Math.sin(o.giro);
            return this.en(
              v,
              t.clavo + u * Math.cos(o.giro) + l.du * lejos,
              o.z + z + l.dz * lejos,
            );
          };
        ctx.fill(
          camino([
            punta(t.a - t.clavo, -t.hoja / 2),
            punta(fin, -t.hoja / 2),
            punta(fin, t.hoja / 2),
            punta(t.a - t.clavo, t.hoja / 2),
          ]),
        );
      }
      for (const c of cuerpos) {
        ctx.globalAlpha = Math.min(1, c.p.escala);
        const m = (t.carton / 2) * c.p.escala,
          x = c.u + l.du * c.fuera,
          z = c.z + l.dz * c.fuera;
        ctx.fill(
          camino(
            [
              [-m, -m],
              [m, -m],
              [m, m],
              [-m, m],
            ].map(([a, b]) => this.en(v, x + a!, z + b!)),
          ),
        );
      }
    }
    ctx.restore();

    for (const { d, o } of datos)
      cosas.push({
        d: hondoDe(o),
        pinta: () => {
          ctx.globalAlpha = d.alfa;
          const mia = g === 1 && d === suyo;
          this.plancha(ctx, v, this.en(v, t.clavo, o.z, o.fuera), o.giro, () => {
            this.hojaDe(ctx, v, d, mia);
            for (const l of luces) {
              ctx.fillStyle = 'rgba(38,35,31,' + l.alfa + ')';
              for (const c of cuerpos) {
                if (Math.abs(c.z - o.z) > t.hoja) continue;
                const lejos = CARTON - HOJA,
                  m = (t.carton / 2) * c.p.escala,
                  x = t.dibujo - t.clavo + l.du * lejos,
                  y = o.z - c.z - l.dz * lejos,
                  x0 = Math.max(t.a - t.clavo, x - m),
                  y0 = Math.max(-t.hoja / 2, y - m),
                  w = Math.min(t.b - t.clavo, x + m) - x0,
                  h = Math.min(t.hoja / 2, y + m) - y0;
                if (w > 0 && h > 0) ctx.fillRect(x0, y0, w, h);
              }
            }
          });
        },
      });
    for (let i = 0; i < FILAS; i++) {
      if (!clavos(i) || (g === 1 && i === elegido)) continue;
      // It holds its paper, so it is always over it.
      const suya = datos.find(({ d }) => Math.abs(d.lugar - i) < 0.5);
      cosas.push({
        d: Math.max(CLAVO, suya ? hondoDe(suya.o) + 0.1 : 0),
        pinta: () =>
          this.clavo3(ctx, this.en(v, t.clavo, this.zEn(v, i), CLAVO), cam.giro, cam.zoom),
      });
    }
    for (const c of cuerpos) {
      const { p } = c;
      cosas.push({
        d: c.fuera,
        pinta: () =>
          this.carton(
            ctx,
            v,
            this.en(v, c.u, c.z, c.fuera),
            c.giro,
            p.tipo,
            t.carton * p.escala,
            Math.min(1, p.escala),
          ),
      });
      if (g < 1 || Math.round(p.lugar) !== elegido)
        cosas.push({ d: c.fuera + 0.5, pinta: () => this.cuerda(ctx, p, cuadro, v, 0) });
    }
    cosas.sort((a, b) => a.d - b.d);
    for (const c of cosas) {
      ctx.save();
      c.pinta();
      ctx.restore();
    }
  }

  /** What is drawn inside is straight on, with its 0, 0 at `p`, on something that is turned by `giro` from the wall. */
  private plancha(ctx: Ctx, v: Vista, p: Punto, giro: number, pinta: () => void): void {
    const t = tabla(v.cam.giro + giro),
      z = v.cam.zoom;
    ctx.save();
    ctx.transform(t.a * z, t.b * z, 0, z, p.x, p.y);
    pinta();
    ctx.restore();
  }

  /** From the front nothing in it changes: it is a picture. */
  private hojaDe(
    ctx: Ctx,
    v: Vista,
    d: { readonly nombre: string; readonly id: number },
    sinLetras: boolean,
  ): void {
    if (v.g > 0) return this.papel3(ctx, v, d, sinLetras);
    const { a, b, clavo, hoja } = v.t;
    this.estampas.poner(
      ctx,
      'hoja ' + d.id + d.nombre + ' ' + this.hoja + ' ' + hoja.toFixed(1),
      [a - clavo - 2, -hoja / 2 - 3, b - a + 4, hoja + 6],
      this.fino * 1.2,
      (c) => this.papel3(c, v, d, false),
    );
  }
  /** The paper hangs from its nail, which is at 0, 0. */
  private papel3(
    ctx: Ctx,
    v: Vista,
    d: { readonly nombre: string; readonly id: number },
    sinLetras: boolean,
  ): void {
    const { t, abre } = v,
      x = t.a - t.clavo,
      w = t.b - t.a,
      h = t.hoja,
      fino = 1.2 / Math.sqrt(v.cam.zoom),
      doblez = 9;
    ctx.fillStyle = '#b9b3a4';
    ctx.fillRect(x + 0.6, -h / 2 - 1.5, w, h);
    ctx.beginPath();
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x + w, -h / 2);
    ctx.lineTo(x + w, h / 2 - doblez);
    ctx.lineTo(x + w - doblez, h / 2);
    ctx.lineTo(x, h / 2);
    ctx.closePath();
    ctx.fillStyle = '#f4f1e8';
    ctx.fill();
    ctx.strokeStyle = '#8b877e';
    ctx.lineWidth = fino;
    ctx.stroke();
    // The corner that got folded.
    ctx.beginPath();
    ctx.moveTo(x + w, h / 2 - doblez);
    ctx.lineTo(x + w - doblez, h / 2 - doblez);
    ctx.lineTo(x + w - doblez, h / 2);
    ctx.closePath();
    ctx.fillStyle = '#dcd7ca';
    ctx.fill();
    ctx.stroke();
    if (sinLetras) return;
    ctx.save();
    ctx.translate(t.texto - t.clavo, -t.altoDelTexto);
    this.tira(ctx, v, d.nombre, abre);
    ctx.restore();
    ctx.save();
    ctx.translate(t.esquina - t.clavo, -t.altoDeLaEsquina);
    this.esquina(ctx, v, d.id, abre);
    ctx.restore();
  }
  /** What it says. From near it is a strip that the rope can go around. */
  private tira(ctx: Ctx, { t, cam }: Vista, texto: string, abre: number): void {
    const z = cam.zoom,
      h = 50 / z;
    if (abre > 0.02) {
      const antes = ctx.globalAlpha;
      ctx.globalAlpha = antes * abre;
      ctx.fillStyle = 'rgba(50,46,40,.22)';
      ctx.fillRect(-t.tira / 2 + 3 / z, -h / 2 + 4 / z, t.tira, h);
      ctx.fillStyle = '#fdfcf8';
      ctx.fillRect(-t.tira / 2, -h / 2, t.tira, h);
      ctx.strokeStyle = '#8b877e';
      ctx.lineWidth = 1.5 / z;
      ctx.strokeRect(-t.tira / 2, -h / 2, t.tira, h);
      ctx.globalAlpha = antes;
    }
    ctx.fillStyle = '#2f3234';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 600 ' + t.letra + 'px Georgia, serif';
    ctx.fillText(texto, -t.tira / 2 + (6 / z) * abre, (-13 / z) * abre, t.tira - (12 / z) * abre);
  }
  private esquina(ctx: Ctx, { t, cam }: Vista, noche: number, abre: number): void {
    const z = cam.zoom,
      w = 64 / z,
      h = 46 / z;
    if (abre > 0.02) {
      const antes = ctx.globalAlpha;
      ctx.globalAlpha = antes * abre;
      for (const [dx, dy, color] of [
        [3, 4, 'rgba(50,46,40,.22)'],
        [0, 0, '#fdfcf8'],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + dx / z, -h / 2 + dy / z);
        ctx.lineTo(w / 2 + dx / z, -h / 2 + dy / z);
        ctx.lineTo(w / 2 + dx / z, h / 2 + dy / z);
        ctx.lineTo(-w / 2 + (14 + dx) / z, h / 2 + dy / z);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.strokeStyle = '#8b877e';
      ctx.lineWidth = 1.5 / z;
      ctx.stroke();
      ctx.globalAlpha = antes;
    }
    ctx.fillStyle = '#4d5053';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 ' + t.numero + 'px system-ui, sans-serif';
    ctx.fillText(enLetras(noche), (3 / z) * abre, (-12 / z) * abre);
  }

  /** The drawing is on a piece of cardboard of its own: it can go with one note or with another. */
  private carton(
    ctx: Ctx,
    v: Vista,
    p: Punto,
    giro: number,
    tipo: string,
    lado: number,
    alfa: number,
  ): void {
    if (lado < 1) return;
    const t = tabla(v.cam.giro + giro),
      grueso = 3.4;
    ctx.globalAlpha *= alfa;
    this.plancha(
      ctx,
      v,
      { x: p.x + t.gx * grueso * v.cam.zoom, y: p.y + t.gy * grueso * v.cam.zoom },
      giro,
      () => {
        ctx.beginPath();
        ctx.roundRect(-lado / 2, -lado / 2, lado, lado, 3);
        ctx.fillStyle = '#a39c8d';
        ctx.fill();
        ctx.strokeStyle = '#5f5b54';
        ctx.lineWidth = 1.3 / Math.sqrt(v.cam.zoom);
        ctx.stroke();
      },
    );
    this.plancha(ctx, v, p, giro, () => {
      ctx.beginPath();
      ctx.roundRect(-lado / 2, -lado / 2, lado, lado, 3);
      ctx.fillStyle = '#e2ddd1';
      ctx.fill();
      ctx.strokeStyle = '#5f5b54';
      ctx.lineWidth = 1.3 / Math.sqrt(v.cam.zoom);
      ctx.stroke();
      if (v.g > 0 || lado !== v.t.carton) this.dibujo(ctx, tipo, lado / 50);
      else
        this.estampas.poner(
          ctx,
          'dibujo ' + tipo + ' ' + lado.toFixed(1),
          [-lado / 2 - 2, -lado / 2 - 2, lado + 4, lado + 4],
          this.fino * 1.2,
          (c) => this.dibujo(c, tipo, lado / 50),
        );
    });
  }

  private clavo3(ctx: Ctx, p: Punto, giro: number, k: number): void {
    const t = tabla(giro);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#4b4f51';
    ctx.lineWidth = 3.4 * k;
    ctx.beginPath();
    ctx.moveTo(p.x + t.gx * CLAVO * k, p.y + t.gy * CLAVO * k);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.save();
    ctx.transform(t.a * k, t.b * k, 0, k, p.x, p.y);
    for (const [dx, dy, r, color] of [
      [t.gx * 2, t.gy * 2, 5.6, '#54585a'],
      [0, 0, 5.6, '#8a8f92'],
      [-1.6, -1.8, 1.6, '#e3e5e6'],
    ] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, 7);
      ctx.fillStyle = color;
      ctx.fill();
      if (r > 2) {
        ctx.strokeStyle = '#3f4345';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** The wind takes it off the wall: it turns, it comes near us and it goes away over the border. */
  private seVuela(
    ctx: Ctx,
    v: Vista,
    { puesto, lugar, f, conCuerpo }: NonNullable<Cuadro['saliente']>,
  ): void {
    const { t } = v,
      giro = this.calma ? 0 : f * 4.4,
      u = f * f * Math.min(this.W * 0.42, 420),
      z = this.zEn(v, lugar) + Math.sin(f * 1.7) * 150,
      fuera = HOJA + 120 * Math.sin(Math.PI * Math.min(1, f * 0.8)),
      medio = (t.a + t.b) / 2;
    ctx.save();
    ctx.globalAlpha = 1 - f ** 3;
    const p = this.en(v, medio + u, z, fuera),
      lado = Math.cos(v.cam.giro + giro) < 0 ? -1 : 1,
      e = 1 - 0.3 * f;
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.35 * f + Math.sin(f * 9) * 0.1);
    ctx.scale(e, e);
    this.plancha(ctx, v, { x: 0, y: 0 }, giro, () => {
      ctx.translate(t.clavo - medio, 0);
      this.hojaDe(ctx, v, { nombre: puesto.nombre, id: puesto.id }, false);
    });
    if (conCuerpo) {
      const q = tabla(v.cam.giro + giro),
        brazo = (t.dibujo - medio) * v.cam.zoom * lado,
        delante = (CARTON - HOJA) * v.cam.zoom * lado;
      this.carton(
        ctx,
        v,
        { x: brazo * q.a * lado - q.gx * delante, y: brazo * q.b * lado - q.gy * delante },
        giro,
        puesto.tipo,
        t.carton,
        1,
      );
    }
    ctx.restore();
  }

  private soplar(ctx: Ctx, cuanto: number, v: Vista): void {
    const t = this.avance * 9;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      const fuera = 14 + azar(i + 60) * 80,
        z = 20 + azar(i) * this.cima,
        largo = 44 + azar(i + 50) * 66,
        u = (((azar(i + 20) + t) % 1) - 0.5) * (this.W + 180),
        q = [0, 0.33, 0.66, 1].map((a, k) =>
          this.en(v, u + largo * a, z + [0, 9, -9, 2][k]!, fuera),
        );
      ctx.strokeStyle = 'rgba(230,236,250,' + (0.45 + 0.4 * azar(i + 9)) * cuanto + ')';
      ctx.lineWidth = 1.4 + fuera / 60;
      ctx.beginPath();
      ctx.moveTo(q[0]!.x, q[0]!.y);
      ctx.bezierCurveTo(q[1]!.x, q[1]!.y, q[2]!.x, q[2]!.y, q[3]!.x, q[3]!.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- the ropes

  private nombreElegido(cuadro: Cuadro): PoseDeDato | undefined {
    const lugar = this.elegido ?? 0;
    return [...cuadro.datos].sort(
      (a, b) => Math.abs(a.lugar - lugar) - Math.abs(b.lugar - lugar),
    )[0];
  }

  private cuerda(ctx: Ctx, p: PoseDeCuerpo, cuadro: Cuadro, v: Vista, brillo: number): void {
    if (this.vieneDeOtroNudo(cuadro, p) || p.escala < 0.05) return;
    const { t, abre, cam } = v,
      nudo = this.nudo(),
      dato = cuadro.datos.find((d) => d.id === p.dato),
      z = this.zEn(v, p.lugar) + t.bajo + p.alza * 0.3,
      zd = this.zEn(v, dato?.lugar ?? p.lugar) + (dato?.alza ?? 0) * 0.35,
      empuja = this.abierta(
        v,
        dato ?? { id: -1, nombre: '', lugar: p.lugar, fondo: 0, alza: 0, alfa: 1 },
        cuadro.viento,
      ).giro,
      // The rope goes with the paper when it opens.
      sobreLaHoja = (u: number): [number, number] => [
        t.clavo + (u - t.clavo) * Math.cos(empuja),
        Math.max(0, u - t.clavo) * Math.sin(empuja),
      ],
      punto = (u: number, alto: number, fuera: number): Punto => {
        const [x, y] = sobreLaHoja(u);
        return this.en(v, x, alto, fuera + y);
      },
      bajo = z - (t.carton / 2) * p.escala + 3,
      pie = punto(t.dibujo, bajo, CARTON + 1),
      cuelga = this.alto * mezclar(0.2, 0.12, abre);
    let a: Punto, medio: Punto, rx: number;
    if (nudo === 'clavo') {
      const zc = this.zEn(v, Math.round(p.lugar)) - 3 * (1 - abre);
      a = this.en(v, t.clavo, zc, CLAVO);
      medio = punto((t.dibujo + t.clavo) / 2, Math.min(bajo, zc) - cuelga, CARTON);
      rx = mezclar(5.4, 16, abre);
    } else if (nudo === 'texto') {
      const u = mezclar(t.texto - t.tira / 2 + 32, t.texto, abre),
        zt = zd + t.altoDelTexto - 9 * (1 - abre);
      a = punto(u, zt, HOJA + 2);
      medio = punto((t.dibujo + u) / 2, Math.min(bajo, zt) - cuelga, CARTON);
      rx = mezclar(13, 48, abre);
    } else {
      const zn = zd + t.altoDeLaEsquina - 9 * (1 - abre);
      a = punto(t.esquina, zn, HOJA + 2);
      medio = punto(
        mezclar(t.dibujo + t.carton * 0.5 + 9, (t.dibujo + t.esquina) / 2, abre),
        bajo - cuelga * 0.7,
        CARTON,
      );
      rx = mezclar(13, 30, abre);
    }
    ctx.save();
    ctx.globalAlpha *= Math.min(1, p.escala) * (nudo === 'clavo' ? 1 : (dato?.alfa ?? 0));
    if (!brillo) {
      ctx.save();
      ctx.translate(2.4 * cam.zoom, 5 * cam.zoom);
      ctx.beginPath();
      ctx.moveTo(pie.x, pie.y);
      ctx.quadraticCurveTo(medio.x, medio.y, a.x, a.y);
      ctx.strokeStyle = 'rgba(38,35,31,.16)';
      ctx.lineWidth = 3 * Math.sqrt(cam.zoom);
      ctx.stroke();
      ctx.restore();
    }
    pintarSoga(ctx, [pie, medio, a], mezclar(3.4, 7.5, abre), brillo);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.atan(Math.tan(cam.giro) * K));
    pintarNudo(ctx, { x: 0, y: 0 }, rx, 1, mezclar(2.4, 7, abre), brillo);
    ctx.restore();
    if (abre > 0.05) pintarNudo(ctx, pie, 13 * abre, 1, 6 * abre);
    ctx.restore();
  }

  // ---- from near

  /** Once near, the chosen one is always in the same place of the screen. */
  private get alLado(): Camara {
    return new Camara(CERCA, this.cerca, { x: 0, y: 0, z: 0 }, { x: this.W / 2, y: this.yCerca });
  }
  protected override baseDeLaSoga(): Punto {
    const t = this.junto!;
    return this.alLado.en(t.dibujo, CARTON + 1, t.bajo - t.carton / 2 + 3);
  }
  protected override anclasDelDorso(): {
    nudo: NudoDeLosDibujos;
    x: number;
    y: number;
    rx: number;
  }[] {
    const t = this.junto!,
      c = this.alLado;
    return [
      { nudo: 'clavo', ...c.en(t.clavo, CLAVO, 0), rx: 16 },
      { nudo: 'texto', ...c.en(t.texto, HOJA, t.altoDelTexto), rx: 48 },
      { nudo: 'noche', ...c.en(t.esquina, HOJA, t.altoDeLaEsquina), rx: 30 },
    ];
  }
  protected override pintarAncla(ctx: Ctx, nudo: NudoDeLosDibujos, cuadro: Cuadro): void {
    const v = this.vista!,
      d = this.nombreElegido(cuadro);
    if (nudo === 'clavo') return this.clavo3(ctx, { x: 0, y: 0 }, v.cam.giro, v.cam.zoom * 1.15);
    if (!d) return;
    ctx.globalAlpha *= d.alfa;
    this.plancha(ctx, v, { x: 0, y: 0 }, 0, () =>
      nudo === 'texto' ? this.tira(ctx, v, d.nombre, 1) : this.esquina(ctx, v, d.id, 1),
    );
  }
}
