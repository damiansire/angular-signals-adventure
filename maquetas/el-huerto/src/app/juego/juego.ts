/*
 * What the two games share: the night that is recorded and gone over with the finger, turning it round, and the rope
 * that is tied. What Angular answers comes from the engine; here it is only gone over and drawn.
 */
import { computed, signal, type Signal, type Type } from '@angular/core';
import type { Corrida, Foto, Lista, Motor, Suceso } from '../motor/motor';
import { aplicar } from '../motor/motor';
import {
  PLOP,
  componer,
  enFila,
  quieto,
  type Cuadro,
  type Paso,
  type PoseDeCuerpo,
  type PoseDeDato,
  type PoseDeEstaca,
  type DondeVa,
} from './componer';
import {
  avanzar,
  limitar,
  mezclar,
  muelle,
  sinMovimiento,
  suave,
  tramo,
  type Muelle,
} from './muelle';
import { Estampas } from './estampas';
import { Soga, pintarNudo, pintarSoga, type Punto } from './soga';
import type { Astro } from './isla/cielo';

export interface Version<N extends string> {
  readonly nudo: N;
  /** What the thing is called, for who does not see it. */
  readonly cosa: string;
  readonly pieza: Type<unknown>;
  readonly codigo: string;
  readonly llave: string;
}
/** Something of the drawing that also exists for the keyboard and for who does not see it. In pixels of the page. */
export interface Lugar {
  readonly que: 'puesto' | 'hoyo' | 'sobre';
  readonly texto: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** How much it leans, in radians. */
  readonly sesgo?: number;
  /** Which one it is among the ones of its kind, if it is not the same as its turn. */
  readonly ref?: number;
}
export interface Medidas {
  readonly codigo: number;
  readonly arco: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly escala: number;
}
interface Ancla<N> {
  readonly nudo: N;
  readonly x: number;
  readonly y: number;
  readonly rx: number;
}
interface AnclaViva<N> extends Ancla<N> {
  readonly dx: Muelle;
  readonly dy: Muelle;
  readonly gira: Muelle;
}
export interface Fisica {
  readonly tx: Muelle;
  readonly ty: Muelle;
  readonly balanceo: Muelle;
  readonly aplaste: Muelle;
  raiz: number;
  agarre: number;
}
interface Mota {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vida: number;
}
interface Noche<T> {
  readonly sucesos: readonly Suceso<T>[];
  readonly fotos: readonly Foto[];
  /** Nothing happens in it but the rain: it is not seen again. */
  readonly crece: boolean;
}
interface Transicion {
  readonly de: Foto;
  readonly a: Foto;
  readonly paso: Paso;
  u: number;
  readonly dura: number;
}
export type Anotar = (que: string, datos?: Record<string, unknown>) => void;
export type Ctx = CanvasRenderingContext2D;

/** Where each thing of the night happens on the arc. */
const VENTANAS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[0.1, 0.9]],
  2: [
    [0.08, 0.46],
    [0.5, 0.92],
  ],
  3: [
    [0.07, 0.42],
    [0.45, 0.66],
    [0.69, 0.92],
  ],
};
const IMAN = 54;
type Pose = PoseDeCuerpo | PoseDeDato | PoseDeEstaca;
interface Resto {
  lugar: number;
  fondo: number;
  alza: number;
  escala: number;
}
const clave = (p: Pose): string =>
    'cuerpo' in p ? p.cuerpo : 'id' in p ? 'd' + p.id : 'e' + p.numero,
  cuanto = (r: Resto): number =>
    Math.abs(r.lugar) + Math.abs(r.fondo) + Math.abs(r.alza) / 40 + Math.abs(r.escala);

export abstract class Juego<T, N extends string> {
  readonly nudo;
  readonly dorso = signal(false);
  readonly oscuro = signal(false);
  readonly porciento = signal(0);
  readonly hayLuna = signal(false);
  readonly linea = signal('');
  readonly lugares = signal<readonly Lugar[]>([]);
  readonly medidas = signal<Medidas>({ codigo: 0, arco: { x: 0, y: 0, w: 0, h: 0 }, escala: 1 });
  /** The rope is in the air, without a finger: it is moved with the arrows. */
  readonly levantada = signal(false);
  readonly version: Signal<Version<N>>;

  protected readonly ctx: Ctx;
  protected W = 360;
  protected H = 640;
  protected s = 1;
  protected foto: Foto = [];
  protected lista: readonly T[] = [];
  protected base: readonly T[] = [];
  protected noche: Noche<T> | null = null;
  protected intento = 0;
  protected calma = false;
  /** How dark it is. */
  protected n = 0;
  protected elegido: number | null = null;
  protected reloj = 0;
  protected dedo: Punto = { x: 0, y: 0 };
  protected readonly fisicas = new Map<string, Fisica>();
  protected readonly golpe = muelle(0, 420, 17);
  protected transicion: Transicion | null = null;
  protected agarra: 'nada' | 'luna' | 'cabo' | 'mundo' = 'nada';
  protected conDedo = false;

  private historia: Suceso<T>[] = [];
  private vida = 1;
  private cuadroPedido = 0;
  private ultimo = 0;
  private puntero: number | null = null;
  private motas: Mota[] = [];

  protected luna = 0;
  private lunaMeta = 0;
  private lunaDesvio = 0;
  /** From 0 to 1: it sets on one side and rises on the other. */
  protected regreso = 0;
  protected readonly brinco = muelle(0, 160, 7);
  protected asomo = 0;
  private yaAmanecio = false;
  protected yaMovioLaLuna = false;

  /** From 0, where everything is seen, to 1, where the knot is. */
  protected haciaElNudo = 0;
  /** How long it takes to get to the other side. */
  protected readonly duraElGiro: number = 0.46;
  private anclas: AnclaViva<N>[] = [];
  private readonly soga = new Soga();
  private cabo: { x: number; y: number } = { x: 0, y: 0 };
  private suelto = false;
  private iman: AnclaViva<N> | null = null;
  private caboDesde: Punto = { x: 0, y: 0 };
  private readonly aprieta = muelle(1, 330, 13);
  private readonly tenso = muelle(1, 240, 12);
  private pulso = -1;
  private luegoRenace = false;
  private luegoVuelve = -1;

  private restos = new Map<string, Resto>();
  private ultimas = new Map<string, Resto>();
  private salta = false;
  private readonly sinResto = new Set<string>();
  private pistas = 0;
  private pistaEn = 0;

  protected constructor(
    protected readonly motor: Motor,
    private readonly lienzo: HTMLCanvasElement,
    protected readonly versiones: readonly Version<N>[],
    private readonly campo: 'huerto' | 'notas',
    private readonly de: Lista<T>,
    protected readonly anotar: Anotar,
    /** What was pulled comes out again in its place, if its body is still there. */
    private readonly resurge: boolean,
  ) {
    this.ctx = lienzo.getContext('2d')!;
    this.nudo = signal<N>(versiones[0]!.nudo);
    this.version = computed(() => versiones.find((v) => v.nudo === this.nudo())!);
    this.calma = sinMovimiento();
  }

  // What each game brings.
  protected abstract sucesosDeLaNoche(): {
    readonly sucesos: readonly Suceso<T>[];
    readonly crece: boolean;
  };
  /** The list with which everything starts again when the knot changes. */
  protected abstract deNuevo(): readonly T[];
  protected abstract colocarMundo(): void;
  protected abstract moverMundo(dt: number): boolean;
  protected abstract pintarFrente(ctx: Ctx, cuadro: Cuadro): void;
  protected abstract pintarDorso(ctx: Ctx, cuadro: Cuadro): void;
  protected abstract pintarAncla(ctx: Ctx, nudo: N, cuadro: Cuadro): void;
  protected abstract anclasDelDorso(): readonly Ancla<N>[];
  protected abstract baseDeLaSoga(): Punto;
  protected abstract tocarFrente(p: Punto): boolean;
  protected abstract arrastrarFrente(p: Punto): void;
  /** With `cancelado`, the browser took the touch away: nothing that a tap does happens. */
  protected abstract soltarFrente(cancelado: boolean): void;
  protected abstract lugaresDelFrente(): readonly Lugar[];
  protected abstract amanecer(foto: Foto): void;
  /** Where the place is that turns round. */
  protected abstract centroDe(lugar: number): Punto;

  empezar(): void {
    const l = this.lienzo;
    l.addEventListener('pointerdown', (e) => this.bajar(e));
    l.addEventListener('pointermove', (e) => this.mueve(e));
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      l.addEventListener(fin, (e) => this.subir(e));
    l.addEventListener('contextmenu', (e) => e.preventDefault());
    new ResizeObserver(() => this.medir()).observe(l);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener(
      'change',
      () => (this.calma = sinMovimiento()),
    );
    this.foto = this.correr([])[0]!;
    this.medir();
  }

  // ---- what happens, answered by Angular

  private correr(sucesos: readonly Suceso<T>[]): Foto[] {
    const corrida: Corrida<T> = {
      pieza: this.version().pieza,
      campo: this.campo,
      de: this.de,
      base: this.base,
      sucesos,
      vida: this.vida,
    };
    return this.motor.correr(corrida);
  }

  /** The picture of the daylight there is now: before the night, or after it. */
  protected fotoDelDia(): Foto {
    return this.noche && this.luna > 0.5 ? this.noche.fotos.at(-1)! : this.foto;
  }
  protected get esDeDia(): boolean {
    return this.n < 0.12;
  }

  /** The hand is going to do something: the night that was gone over stays as it was left. */
  protected cerrarLaNoche(): void {
    if (!this.noche) return;
    const { sucesos, fotos } = this.noche;
    if (this.luna > 0.5) {
      this.historia.push(...sucesos);
      for (const s of sucesos) this.lista = aplicar(this.de, this.lista, s);
      this.foto = fotos.at(-1)!;
      this.regreso = 0.0001;
    }
    this.noche = null;
    this.intento++;
    this.luna = this.lunaMeta = 0;
    this.porciento.set(0);
    this.yaAmanecio = false;
    this.linea.set('');
  }

  protected suceder(s: Suceso<T>, desde: number, dura: number, sinResto?: string): void {
    this.cerrarLaNoche();
    this.historia.push(s);
    this.lista = aplicar(this.de, this.lista, s);
    const fotos = this.correr(this.historia);
    this.pasar(fotos.at(-2)!, fotos.at(-1)!, s, desde, dura, sinResto);
  }

  private pasar(de: Foto, a: Foto, paso: Paso, u: number, dura: number, sinResto?: string): void {
    this.foto = a;
    this.transicion = { de, a, paso, u, dura: this.calma ? dura * 0.6 : dura };
    this.salta = true;
    if (sinResto) this.sinResto.add(sinResto);
    if (this.elegido !== null && this.elegido >= a.length)
      this.elegido = a.length ? a.length - 1 : null;
    this.avisarLugares();
    this.despertar();
  }

  /** The same things in the same places, with nothing behind them. */
  protected asentar(): void {
    this.base = this.lista;
    this.historia = [];
  }

  private grabarLaNoche(): void {
    const { sucesos, crece } = this.sucesosDeLaNoche(),
      fotos = this.correr([...this.historia, ...sucesos]);
    this.transicion = null;
    this.salta = true;
    this.noche = { sucesos, crece, fotos: fotos.slice(this.historia.length) };
    this.yaMovioLaLuna = true;
    this.linea.set('');
    this.anotar('noche', {
      nudo: this.nudo(),
      intento: this.intento,
      sucesos: sucesos.map((s) => (s.que === 'sale' ? s.que + ' ' + s.id : s.que)),
    });
  }

  private renacer(): void {
    const antes = this.fotoDelDia();
    this.cerrarLaNoche();
    this.vida++;
    this.intento = 0;
    this.base = this.lista = this.deNuevo();
    this.historia = [];
    this.pasar(antes, this.correr([])[0]!, { que: 'nace' }, 0, 1.7);
  }

  private cuadroDeAhora(): Cuadro {
    const o = { resurge: this.resurge, calma: this.calma, sitio: this.sitioDe };
    if (this.noche) {
      const { fotos, sucesos } = this.noche,
        v = VENTANAS[sucesos.length] ?? VENTANAS[3]!;
      let i = 0;
      while (i < sucesos.length - 1 && this.luna > v[i]![1]) i++;
      return componer(fotos[i]!, fotos[i + 1]!, sucesos[i]!, tramo(this.luna, ...v[i]!), o);
    }
    const t = this.transicion;
    return t ? componer(t.de, t.a, t.paso, t.u, o) : quieto(this.foto, this.sitioDe);
  }
  /** Where each one goes: by its turn, if nobody says otherwise. */
  protected readonly sitioDe: DondeVa = enFila;

  /** What jumps from one place to another goes there: it never appears there. */
  private sinSaltos(c: Cuadro): Cuadro {
    const ahora = new Map<string, Resto>();
    for (const p of [...c.cuerpos, ...c.datos, ...c.estacas]) {
      const id = clave(p),
        escala = 'escala' in p ? p.escala : p.alfa,
        antes = this.ultimas.get(id);
      if (this.salta && antes && !this.sinResto.has(id)) {
        const r = {
          lugar: antes.lugar - p.lugar,
          fondo: antes.fondo - p.fondo,
          alza: antes.alza - p.alza,
          escala: antes.escala - escala,
        };
        if (cuanto(r) > 0.01) this.restos.set(id, r);
      }
      const r = this.restos.get(id);
      if (r) {
        p.lugar += r.lugar;
        p.fondo += r.fondo;
        p.alza += r.alza;
        if ('escala' in p) p.escala = Math.max(0, p.escala + r.escala);
        else p.alfa = limitar(p.alfa + r.escala, 0, 1);
      }
      ahora.set(id, {
        lugar: p.lugar,
        fondo: p.fondo,
        alza: p.alza,
        escala: 'escala' in p ? p.escala : p.alfa,
      });
    }
    this.salta = false;
    this.sinResto.clear();
    this.ultimas = ahora;
    return c;
  }

  // ---- the clock, which sleeps when nothing moves

  protected despertar(): void {
    if (!this.cuadroPedido) this.cuadroPedido = requestAnimationFrame((t) => this.cuadro(t));
  }

  private cuadro(ts: number): void {
    const dt = this.ultimo ? Math.min((ts - this.ultimo) / 1000, 0.05) : 1 / 60;
    this.ultimo = ts;
    this.reloj += dt;
    this.cuadroPedido = 0;
    const vivo = this.mover(dt);
    this.pintar();
    if (vivo) this.despertar();
    else {
      this.ultimo = 0;
      this.prepararPista();
    }
  }

  private mover(dt: number): boolean {
    let vivo = this.agarra !== 'nada';
    if (this.moverLuna(dt)) vivo = true;
    const t = this.transicion;
    if (t) {
      t.u += dt / t.dura;
      if (t.u >= 1) this.transicion = null;
      vivo = true;
    }
    for (const [id, r] of this.restos) {
      const f = Math.exp(-dt * 9);
      r.lugar *= f;
      r.fondo *= f;
      r.alza *= f;
      r.escala *= f;
      if (cuanto(r) < 0.004) this.restos.delete(id);
      vivo = true;
    }
    for (const [id, f] of this.fisicas) {
      let quieta = true;
      for (const m of [f.tx, f.ty, f.balanceo, f.aplaste]) if (avanzar(m, dt)) quieta = false;
      if (!quieta) vivo = true;
      else if (f.tx.x === 0 && f.ty.x === 0 && this.agarra !== 'mundo') this.fisicas.delete(id);
    }
    this.motas = this.motas.filter((m) => {
      m.vy += 1150 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vida -= dt;
      return m.vida > 0;
    });
    if (this.motas.length) vivo = true;
    if (avanzar(this.golpe, dt)) vivo = true;
    if (this.moverMundo(dt)) vivo = true;
    if (this.moverDorso(dt)) vivo = true;
    return vivo;
  }

  private moverLuna(dt: number): boolean {
    let vivo = avanzar(this.brinco, dt);
    if (this.hayLuna() && this.asomo < 1) {
      this.asomo = Math.min(1, this.asomo + dt / 0.9);
      vivo = true;
    }
    if (this.regreso > 0) {
      this.regreso += dt / 0.95;
      if (this.regreso >= 1) this.regreso = 0;
      vivo = true;
    }
    const antes = this.luna;
    if (this.luna !== this.lunaMeta) {
      // It follows the finger, and it weighs: a fast one does not skip what happens.
      const v = limitar((this.lunaMeta - this.luna) * 14, -0.95, 0.95) * dt;
      this.luna = Math.abs(this.lunaMeta - this.luna) < 0.0015 ? this.lunaMeta : this.luna + v;
      vivo = true;
    }
    if (this.luna > 0 && !this.noche) this.grabarLaNoche();
    this.n = suave(tramo(this.luna, 0, 0.09)) * (1 - suave(tramo(this.luna, 0.91, 0.995)));
    if (this.noche) {
      if (this.luna >= 0.995 && !this.yaAmanecio) {
        this.yaAmanecio = true;
        this.anotar('amanece', { nudo: this.nudo() });
        const { fotos, crece } = this.noche;
        if (crece) {
          this.luna = this.lunaMeta = 1;
          if (this.agarra === 'luna') this.agarra = 'nada';
          this.cerrarLaNoche();
          this.intento = 0;
          this.salta = true;
        }
        this.amanecer(fotos.at(-1)!);
        this.avisarLugares();
      } else if (this.luna < 0.9) this.yaAmanecio = false;
      if (this.noche && this.luna === 0 && this.lunaMeta === 0) {
        this.noche = null;
        this.intento++;
        this.salta = true;
      }
    }
    if (antes !== this.luna) {
      this.porciento.set(Math.round(this.luna * 100));
      if (this.oscuro() !== !this.esDeDia) {
        this.oscuro.set(!this.esDeDia);
        this.avisarLugares();
      }
    }
    return vivo;
  }

  /** If the hand has not found it, the moon stirs by itself. Three times, and never again. */
  private prepararPista(): void {
    clearTimeout(this.pistaEn);
    if (this.pistas >= 3 || !this.hayLuna() || this.yaMovioLaLuna || this.dorso() || this.calma)
      return;
    this.pistaEn = window.setTimeout(() => {
      if (this.yaMovioLaLuna || this.agarra !== 'nada') return;
      this.pistas++;
      this.brinco.v = 95;
      this.anotar('pista', { que: 'luna' });
      this.despertar();
    }, 5200);
  }

  // ---- the hand

  private punto(e: PointerEvent): Punto {
    const c = this.lienzo.getBoundingClientRect();
    return { x: (e.clientX - c.left) / this.s, y: (e.clientY - c.top) / this.s };
  }

  private bajar(e: PointerEvent): void {
    if (this.puntero !== null || e.button > 0) return;
    const p = (this.dedo = this.punto(e));
    this.conDedo = e.pointerType !== 'mouse';
    if (this.enLaLuna(p)) {
      this.agarra = 'luna';
      const l = this.lugarDeLaLuna();
      this.lunaDesvio = Math.hypot(p.x - l.x, p.y - l.y) < 40 ? p.x - l.x : 0;
      if (this.dorso()) this.darVuelta(false);
      this.moverLunaA(p);
    } else if (this.dorso()) {
      if (this.haciaElNudo > 0.9) this.tocarDorso(p);
    } else if (this.haciaElNudo < 0.1 && this.tocarFrente(p)) this.agarra = 'mundo';
    if (this.agarra !== 'nada') {
      this.puntero = e.pointerId;
      try {
        this.lienzo.setPointerCapture(e.pointerId);
      } catch {
        /* It was already let go. */
      }
    }
    this.despertar();
  }

  private mueve(e: PointerEvent): void {
    const p = this.punto(e);
    if (e.pointerId !== this.puntero) {
      if (e.pointerType === 'mouse' && this.puntero === null) {
        this.lienzo.style.cursor = this.cursor(p);
        this.pasarPorEncima?.(p);
      }
      return;
    }
    this.dedo = p;
    if (this.agarra === 'luna') this.moverLunaA(p);
    else if (this.agarra === 'mundo') this.arrastrarFrente(p);
    this.despertar();
  }

  private subir(e: PointerEvent): void {
    if (e.pointerId !== this.puntero) return;
    this.puntero = null;
    const que = this.agarra,
      cancelado = e.type !== 'pointerup';
    this.agarra = 'nada';
    if (que === 'mundo') this.soltarFrente(cancelado);
    if (que === 'cabo') this.soltarCabo(cancelado);
    if (que === 'luna') {
      // Almost there is there.
      if (this.lunaMeta < 0.05) this.lunaMeta = 0;
      if (this.lunaMeta > 0.93) this.lunaMeta = 1;
    }
    this.despertar();
  }

  /** The mouse goes over it, without pressing. */
  protected pasarPorEncima?(p: Punto): void;

  protected cursor(p: Punto): string {
    if (this.enLaLuna(p)) return 'grab';
    if (this.dorso()) return this.cercaDelCabo(p) || this.anclaEn(p) ? 'grab' : 'default';
    return this.puedeTocar(p) ? 'grab' : 'default';
  }
  protected abstract puedeTocar(p: Punto): boolean;

  protected mota(x: number, y: number, cuantas: number, fuerza: number): void {
    if (this.calma) return;
    for (let i = 0; i < cuantas; i++) {
      const a = -Math.PI * (0.12 + 0.76 * Math.random()),
        v = fuerza * (0.4 + 0.8 * Math.random());
      this.motas.push({
        x: x + (Math.random() - 0.5) * 18,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 1.4 + Math.random() * 3,
        vida: 0.45 + Math.random() * 0.4,
      });
    }
  }
  protected pintarMotas(ctx: Ctx, suelo: number): void {
    ctx.fillStyle = '#77726a';
    for (const m of this.motas) {
      if (m.y > suelo + 14) continue;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * Math.min(1, m.vida * 4), 0, 7);
      ctx.fill();
    }
  }
  protected vibrar(ms: number): void {
    if (this.conDedo) navigator.vibrate?.(ms);
  }

  protected fisica(cuerpo: string): Fisica {
    let f = this.fisicas.get(cuerpo);
    if (!f) {
      f = {
        tx: muelle(0, 300, 13),
        ty: muelle(0, 300, 13),
        balanceo: muelle(0, 130, 6.5),
        aplaste: muelle(0, 320, 13),
        raiz: 0,
        agarre: 30,
      };
      this.fisicas.set(cuerpo, f);
    }
    return f;
  }

  get lugarElegido(): number {
    return this.elegido ?? 0;
  }
  protected elegir(lugar: number): void {
    this.elegido = lugar;
    this.brilla = 1;
    this.despertar();
  }
  /** How much the rope of the one that was touched shines. */
  protected brilla = 0;

  // ---- the moon

  protected readonly arco = { cx: 180, medio: 138, base: 556, alto: 84 };

  protected enElArco(t: number): Punto {
    const { cx, medio, base, alto } = this.arco,
      u = limitar(t, 0, 1);
    return {
      x: cx - medio + 2 * medio * u,
      y: base - alto * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)),
    };
  }
  protected lugarDeLaLuna(): Punto {
    if (this.regreso > 0) {
      const a = this.enElArco(this.regreso < 0.5 ? 1 : 0),
        h = this.regreso < 0.5 ? this.regreso * 2 : (1 - this.regreso) * 2;
      return { x: a.x, y: a.y + h * h * 120 };
    }
    const p = this.enElArco(this.luna + this.brinco.x / 100);
    return { x: p.x, y: p.y + (1 - suave(this.asomo)) * 120 };
  }
  /** The moon as it is now, for the ones that see it go round an island. */
  protected astro(): Astro {
    const { arco, luna, asomo, regreso, n } = this;
    return {
      arco,
      luna,
      asomo,
      regreso,
      n,
      cerca: this.enElArco(luna + this.brinco.x / 100),
      agarrada: this.agarra === 'luna',
    };
  }
  protected enLaLuna(p: Punto): boolean {
    if (!this.hayLuna() || this.regreso > 0) return false;
    const l = this.lugarDeLaLuna();
    if (Math.hypot(p.x - l.x, p.y - l.y) < 38) return true;
    const { cx, medio } = this.arco;
    return (
      Math.abs(p.x - cx) < medio &&
      Math.abs(p.y - this.enElArco((p.x - cx + medio) / (2 * medio)).y) < 24
    );
  }
  private moverLunaA(p: Punto): void {
    const { cx, medio } = this.arco;
    this.llevarLuna((p.x - this.lunaDesvio - cx + medio) / (2 * medio));
  }
  llevarLuna(t: number): void {
    if (!this.hayLuna() || this.regreso > 0) return;
    if (this.dorso()) this.darVuelta(false);
    this.lunaMeta = limitar(t, 0, 1);
    if (this.lunaMeta < 0.012 && !this.noche) this.lunaMeta = 0;
    this.despertar();
  }
  empujarLuna(d: number): void {
    const t = this.lunaMeta + d;
    this.llevarLuna(t < 0.03 ? 0 : t > 0.97 ? 1 : t);
  }

  protected pintarLuna(ctx: Ctx): void {
    if (!this.hayLuna()) return;
    const { n } = this,
      ver = suave(this.asomo),
      tinta =
        'rgba(' +
        [0, 1, 2].map((i) => Math.round(mezclar(70, [214, 218, 236][i]!, n))).join(',') +
        ',';
    ctx.save();
    ctx.globalAlpha = ver;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = tinta + '.42)';
    ctx.setLineDash([0.1, 9]);
    const linea = (a: number, b: number): void => {
      ctx.beginPath();
      const [de, hasta] = [Math.acos(1 - 2 * a), Math.acos(1 - 2 * b)];
      for (let i = 0; i <= 48; i++) {
        const p = this.enElArco((1 - Math.cos(mezclar(de, hasta, i / 48))) / 2);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };
    linea(0, 1);
    if (this.luna > 0.01) {
      ctx.setLineDash([]);
      ctx.strokeStyle = tinta + '.7)';
      linea(0, this.luna);
    }
    ctx.setLineDash([]);
    const p = this.lugarDeLaLuna(),
      r = 21 + (this.agarra === 'luna' ? 2.5 : 0),
      piso = this.arco.base + 26;
    ctx.beginPath();
    ctx.rect(0, 0, this.W, piso);
    ctx.clip();
    if (n > 0.02) {
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 3.2);
      g.addColorStop(0, 'rgba(255,250,230,' + 0.42 * n + ')');
      g.addColorStop(1, 'rgba(255,250,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, 7);
    ctx.fillStyle = n > 0.5 ? '#fffbea' : '#fbfaf7';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = n > 0.5 ? '#d8d2bb' : '#6c6f72';
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,120,118,.24)';
    for (const [x, y, q] of [
      [-7, -5, 5],
      [6, 3, 6.4],
      [-4, 9, 3.4],
      [8, -9, 2.8],
    ] as const) {
      ctx.beginPath();
      ctx.arc(p.x + x, p.y + y, q, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- turning it round, and the rope

  darVuelta(si = !this.dorso(), lugar = this.elegido ?? 0): void {
    if (si === this.dorso() || !this.hayLuna()) return;
    const foto = this.fotoVisible();
    if (si && !foto.length) return;
    this.elegido = limitar(lugar, 0, Math.max(0, foto.length - 1));
    this.dorso.set(si);
    this.levantada.set(false);
    this.linea.set('');
    if (si) {
      this.anotar('da vuelta', { nudo: this.nudo() });
      this.colocarSoga();
      this.soga.pulsar(5);
    } else {
      this.soltarTodo();
      this.pulso = this.luegoVuelve = -1;
      // Whoever does not wait for the rope finds them born all the same.
      if (this.luegoRenace) {
        this.luegoRenace = false;
        this.renacer();
      }
    }
    this.despertar();
  }
  /** What is seen where the moon is now. */
  protected fotoVisible(): Foto {
    return this.noche && !this.esDeDia ? this.fotoDeLaLuna() : this.fotoDelDia();
  }
  protected get avance(): number {
    return this.luna;
  }
  private fotoDeLaLuna(): Foto {
    const { fotos, sucesos } = this.noche!,
      v = VENTANAS[sucesos.length] ?? VENTANAS[3]!;
    let i = 0;
    while (i < sucesos.length && this.luna > v[i]![0] + (v[i]![1] - v[i]![0]) * 0.6) i++;
    return fotos[i]!;
  }

  private soltarTodo(): void {
    this.suelto = false;
    this.iman = null;
    if (this.agarra === 'cabo') this.agarra = 'nada';
  }
  private get atada(): AnclaViva<N> {
    return this.anclas.find((a) => a.nudo === this.nudo())!;
  }
  private donde(a: AnclaViva<N>): Punto {
    return { x: a.x + a.dx.x, y: a.y + a.dy.x };
  }
  private largoDe(a: Punto, b: Punto): number {
    return Math.max(Math.hypot(a.x - b.x, a.y - b.y), 72);
  }
  private colocarSoga(): void {
    const b = this.baseDeLaSoga(),
      a = this.donde(this.atada);
    this.cabo = { ...a };
    this.soga.colocar(b, a, this.largoDe(a, b) * 1.04);
    this.aprieta.x = this.aprieta.meta = 1;
    this.tenso.x = this.tenso.meta = 1.04;
  }
  private cercaDelCabo(p: Punto): boolean {
    if (Math.hypot(p.x - this.cabo.x, p.y - this.cabo.y) < 32) return true;
    return this.soga.puntos.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 22);
  }
  private anclaEn(p: Punto, radio = IMAN): AnclaViva<N> | null {
    let mejor: AnclaViva<N> | null = null,
      d = radio;
    for (const a of this.anclas) {
      const e = Math.hypot(p.x - a.x, p.y - a.y);
      if (e < d) [mejor, d] = [a, e];
    }
    return mejor;
  }

  private tocarDorso(p: Punto): void {
    if (this.pulso > -1 || this.luegoVuelve >= 0) return;
    const a = this.anclaEn(p);
    if (this.levantada()) {
      this.levantada.set(false);
      if (a) this.iman = a;
      this.soltarCabo();
      return;
    }
    if (this.cercaDelCabo(p)) {
      if (!this.esDeDia) {
        // In the dark it sways, and it does not come off.
        this.soga.pulsar(4);
        this.brinco.v = 60;
        this.anotar('soga a oscuras');
        return;
      }
      this.agarra = 'cabo';
      this.caboDesde = p;
      return;
    }
    if (a) {
      a.gira.v += 3.2;
      a.dy.v -= 120;
    }
  }

  /** With the keyboard, or with two touches: it stays in the air, over one of the things. */
  levantar(): void {
    if (
      !this.dorso() ||
      this.haciaElNudo < 0.9 ||
      !this.esDeDia ||
      this.pulso > -1 ||
      this.luegoVuelve >= 0
    )
      return;
    if (this.levantada()) {
      this.levantada.set(false);
      this.soltarCabo();
      return;
    }
    this.levantada.set(true);
    this.suelto = true;
    this.iman = this.atada;
    this.aprieta.meta = 0;
    this.despertar();
  }
  apuntar(d: number): void {
    if (!this.levantada()) return;
    const i = this.anclas.indexOf(this.iman ?? this.atada);
    this.iman = this.anclas[(i + d + this.anclas.length) % this.anclas.length]!;
    this.despertar();
  }
  cancelar(): void {
    if (this.levantada()) {
      this.levantada.set(false);
      this.iman = null;
      this.soltarCabo();
    } else if (this.dorso()) this.darVuelta(false);
  }
  /** What the rope is over now, to be said aloud. */
  apuntada(): string {
    const n = this.iman?.nudo ?? this.nudo();
    return this.versiones.find((v) => v.nudo === n)!.cosa;
  }

  private soltarCabo(cancelado = false): void {
    if (cancelado) this.iman = null;
    if (!this.suelto) {
      // It was only touched: it waits in the air for the second touch.
      if (
        !cancelado &&
        Math.hypot(this.dedo.x - this.caboDesde.x, this.dedo.y - this.caboDesde.y) < 9 &&
        this.agarra === 'nada'
      )
        this.levantar();
      else this.aprieta.meta = 1;
      return;
    }
    // In the air it does not stay: `track` always asks for something. It goes back to where it was.
    const a = this.iman ?? this.atada,
      nuevo = a.nudo !== this.nudo();
    this.suelto = false;
    this.iman = null;
    this.anotar('ata', { a: a.nudo, nuevo });
    this.nudo.set(a.nudo);
    this.aprieta.x = 0;
    this.aprieta.meta = 1;
    this.tenso.x = 1.5;
    this.tenso.meta = 1.015;
    const b = this.baseDeLaSoga(),
      l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    a.dx.v += ((b.x - a.x) / l) * 260;
    a.dy.v += ((b.y - a.y) / l) * 260 - 60;
    a.gira.v += (b.x > a.x ? 1 : -1) * 4.4;
    this.vibrar(16);
    this.pulso = -0.3;
    this.luegoRenace = nuevo;
    this.despertar();
  }

  private moverDorso(dt: number): boolean {
    let vivo = false;
    const meta = this.dorso() ? 1 : 0;
    if (this.haciaElNudo !== meta) {
      const d = dt / this.duraElGiro;
      this.haciaElNudo = meta
        ? Math.min(1, this.haciaElNudo + d)
        : Math.max(0, this.haciaElNudo - d);
      vivo = true;
    }
    if (this.brilla > 0 && this.haciaElNudo === 0) {
      this.brilla = Math.max(0, this.brilla - dt / 1.6);
      vivo = true;
    }
    if (this.haciaElNudo === 0) return vivo;
    const enElAire = this.agarra === 'cabo' || this.levantada();
    if (this.agarra === 'cabo') {
      const d = Math.hypot(this.dedo.x - this.caboDesde.x, this.dedo.y - this.caboDesde.y);
      // First the turns get loose, and then it comes off.
      if (!this.suelto) {
        this.aprieta.meta = 1 - limitar(d / 20, 0, 1);
        if (d > 20) {
          this.suelto = true;
          this.vibrar(6);
          this.atada.gira.v -= 2.4;
          // Everything that it can be tied to stirs, and all of it the same.
          for (const a of this.anclas) a.dy.v -= 105;
        }
      } else this.iman = this.anclaEn(this.dedo);
    }
    const base = this.baseDeLaSoga(),
      f = this.levantada()
        ? { x: (this.iman ?? this.atada).x, y: (this.iman ?? this.atada).y - 30 }
        : this.dedo;
    for (const a of this.anclas) {
      const cerca = enElAire && this.suelto && a === this.iman;
      a.dx.meta = cerca ? (f.x - a.x) * 0.2 : 0;
      a.dy.meta = cerca ? (f.y - a.y) * 0.2 - 4 : 0;
      for (const m of [a.dx, a.dy, a.gira]) if (avanzar(m, dt)) vivo = true;
    }
    if (enElAire && this.suelto) {
      const a = this.iman && this.donde(this.iman),
        va = a ? { x: mezclar(f.x, a.x, 0.72), y: mezclar(f.y, a.y, 0.72) } : f,
        k = 1 - Math.exp(-dt * (this.levantada() ? 13 : 30));
      this.cabo.x += (va.x - this.cabo.x) * k;
      this.cabo.y += (va.y - this.cabo.y) * k;
      this.tenso.meta = 1.22;
      if (Math.hypot(va.x - this.cabo.x, va.y - this.cabo.y) > 0.2) vivo = true;
    } else {
      const a = this.donde(this.atada),
        k = 1 - Math.exp(-dt * 26);
      this.cabo.x += (a.x - this.cabo.x) * k;
      this.cabo.y += (a.y - this.cabo.y) * k;
      if (this.pulso < 0 && this.tenso.meta === 1.22) this.tenso.meta = 1.015;
    }
    if (avanzar(this.aprieta, dt)) vivo = true;
    if (avanzar(this.tenso, dt)) vivo = true;
    this.soga.avanzar(
      dt,
      base,
      this.cabo,
      this.largoDe(base, this.cabo) * Math.max(0.94, this.tenso.x),
    );
    if (!this.soga.quieta) vivo = true;
    if (this.pulso > -1) {
      const antes = this.pulso;
      this.pulso += dt / (this.pulso < 0 ? 0.55 : 0.36);
      if (antes < 0 && this.pulso >= 0) this.soga.pulsar(this.calma ? 0 : 5);
      vivo = true;
      if (this.pulso >= 1) {
        this.pulso = -1;
        this.llegaElPulso();
        if (this.luegoRenace) {
          this.luegoRenace = false;
          this.renacer();
          this.luegoVuelve = 0.62;
        }
      }
    }
    if (this.luegoVuelve >= 0) {
      this.luegoVuelve -= dt;
      vivo = true;
      if (this.luegoVuelve < 0) {
        this.luegoVuelve = -1;
        this.darVuelta(false);
      }
    }
    return vivo;
  }
  protected abstract llegaElPulso(): void;

  // ---- the drawing

  /** While the ones of the new knot are born, the ones of the old one leave without their rope. */
  protected vieneDeOtroNudo(cuadro: Cuadro, p: PoseDeCuerpo): boolean {
    const t = this.transicion;
    return (
      t?.paso.que === 'nace' &&
      cuadro.cuerpos.includes(p) &&
      t.de.some((q) => q.cuerpo === p.cuerpo)
    );
  }

  private medir(): void {
    const l = this.lienzo,
      w = l.clientWidth,
      h = l.clientHeight,
      dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h) return;
    l.width = Math.round(w * dpr);
    l.height = Math.round(h * dpr);
    this.s = limitar(Math.min(w / 360, h / 640), 0.5, 1.9);
    this.W = w / this.s;
    this.H = h / this.s;
    this.colocarArco();
    this.colocarMundo();
    this.anclas = this.anclasDelDorso().map((a) => ({
      ...a,
      dx: muelle(0, 260, 11),
      dy: muelle(0, 260, 11),
      gira: muelle(0, 190, 8),
    }));
    // The rope that is in the air stays over the same thing, that is now somewhere else.
    this.iman = this.anclas.find((a) => a.nudo === this.iman?.nudo) ?? null;
    this.colocarSoga();
    const { cx, medio, base, alto } = this.arco;
    this.medidas.set({
      codigo: this.altoDelDorso * this.s - 82 * limitar(this.s, 1, 1.55),
      arco: {
        x: (cx - medio - 24) * this.s,
        y: (Math.min(base, base - alto) - 24) * this.s,
        w: (medio * 2 + 48) * this.s,
        h: (Math.abs(alto) + 48) * this.s,
      },
      escala: this.s,
    });
    this.avisarLugares();
    this.pintar();
    this.despertar();
  }
  /** With `alto` below 0 the arc hangs, as the near half of an orbit. */
  protected colocarArco(): void {
    Object.assign(this.arco, {
      cx: this.W / 2,
      medio: Math.min(this.W - 84, 540) / 2,
      base: this.H - 84,
      alto: 84,
    });
  }
  /** Down to here goes the world; below it is the moon. */
  protected get altoDelDorso(): number {
    return this.H - 208;
  }

  protected avisarLugares(): void {
    this.lugares.set(this.lugaresDelFrente());
  }
  protected enPagina(
    que: Lugar['que'],
    texto: string,
    x: number,
    y: number,
    w: number,
    h: number,
    sesgo = 0,
    ref?: number,
  ): Lugar {
    const { s } = this;
    return { que, texto, x: x * s, y: y * s, w: w * s, h: h * s, sesgo, ref };
  }

  private pintar(): void {
    const { ctx, W, H } = this,
      dpr = this.lienzo.width / this.lienzo.clientWidth,
      e = this.s * dpr,
      cuadro = this.sinSaltos(this.cuadroDeAhora());
    ctx.setTransform(e, 0, 0, e, 0, 0);
    ctx.fillStyle = '#c9c5bc';
    ctx.fillRect(0, 0, W, H);
    this.pintarMundo(ctx, cuadro);
    this.pintarLuna(ctx);
  }

  /** Everything but the moon, from the side it is being looked at. */
  protected pintarMundo(ctx: Ctx, cuadro: Cuadro): void {
    const { W } = this,
      g = suave(this.haciaElNudo),
      lado = Math.cos(Math.PI * g),
      c = this.centroDe(this.elegido ?? 0),
      m = { x: W / 2, y: this.altoDelDorso * 0.55 };
    ctx.save();
    ctx.translate(0, this.golpe.x);
    if (this.calma || g === 0 || g === 1) {
      if (g < 1) this.pintarFrente(ctx, cuadro);
      if (g > 0) {
        ctx.globalAlpha = g;
        this.pintarElDorso(ctx, cuadro);
        ctx.globalAlpha = 1;
      }
    } else if (lado > 0) {
      // It comes closer to the one that was chosen, and it closes like a lid.
      const z = 1 + g * 1.4,
        t = g * 2;
      ctx.translate(mezclar(c.x, m.x, t), mezclar(c.y, m.y, t));
      ctx.scale(lado * z, z);
      ctx.translate(-c.x, -c.y);
      this.pintarFrente(ctx, cuadro);
    } else {
      ctx.translate(m.x, m.y);
      ctx.scale(-lado, mezclar(1.12, 1, (g - 0.5) * 2));
      ctx.translate(-m.x, -m.y);
      this.pintarElDorso(ctx, cuadro);
    }
    ctx.restore();
  }

  private pintarElDorso(ctx: Ctx, cuadro: Cuadro): void {
    this.pintarDorso(ctx, cuadro);
    this.pintarLoAtado(ctx, cuadro);
    if (this.n > 0.01) this.oscurecer(ctx, this.n);
  }
  /** How much what it is tied to leans. */
  protected readonly ladeo: number = 0;
  /** The things it can be tied to, and the rope. */
  protected pintarLoAtado(ctx: Ctx, cuadro: Cuadro): void {
    const enElAire = (this.agarra === 'cabo' || this.levantada()) && this.suelto,
      atada = this.atada,
      brillo = this.pulso >= 0 ? 0.6 : 0;
    for (const a of this.anclas) {
      const d = this.donde(a);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(a.gira.x * 0.12);
      if (enElAire && a === this.iman) ctx.scale(1.07, 1.07);
      this.pintarAncla(ctx, a.nudo, cuadro);
      ctx.restore();
    }
    const base = this.baseDeLaSoga();
    pintarSoga(ctx, this.soga.puntos, 7.5, brillo);
    pintarNudo(ctx, base, 13, 1, 6, 0);
    if (enElAire) {
      // A loop, open, looking for something to go around.
      const r = 15;
      ctx.save();
      ctx.translate(this.cabo.x, this.cabo.y);
      const vuelta: Punto[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI * (0.5 + (i / 14) * 1.94);
        vuelta.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.86 });
      }
      pintarSoga(ctx, vuelta, 7, this.iman ? 0.8 : 0.25);
      ctx.restore();
    } else {
      const q = this.donde(atada);
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(this.ladeo);
      pintarNudo(ctx, { x: 0, y: 0 }, atada.rx, this.aprieta.x, 7, brillo);
      ctx.restore();
    }
    if (this.pulso >= 0) {
      const q = this.soga.puntos,
        i = (1 - this.pulso) * (q.length - 1),
        a = q[Math.floor(i)]!,
        b = q[Math.ceil(i)]!,
        x = mezclar(a.x, b.x, i % 1),
        y = mezclar(a.y, b.y, i % 1),
        luz = ctx.createRadialGradient(x, y, 0, x, y, 17);
      luz.addColorStop(0, 'rgba(255,240,214,1)');
      luz.addColorStop(0.35, 'rgba(255,196,130,.85)');
      luz.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = luz;
      ctx.fillRect(x - 17, y - 17, 34, 34);
    }
  }

  protected readonly estampas = new Estampas();
  /** Pixels of the canvas for each unit of the drawing. */
  protected get fino(): number {
    return (this.lienzo.width / this.lienzo.clientWidth) * this.s;
  }

  protected oscurecer(ctx: Ctx, n: number): void {
    ctx.fillStyle = 'rgba(24,29,54,' + 0.5 * n + ')';
    ctx.fillRect(-this.W * 2, -this.H, this.W * 5, this.H * 3);
  }

  /** For the tests: where things are, and what Angular left. */
  mirar(): Record<string, unknown> {
    const { s } = this,
      px = (p: Punto): Punto => ({ x: p.x * s, y: p.y * s });
    return {
      foto: this.fotoVisible(),
      luna: this.luna,
      haciaElNudo: this.haciaElNudo,
      dormido: !this.cuadroPedido,
      regreso: this.regreso,
      nudo: this.nudo(),
      pulso: this.pulso,
      lunaEn: px(this.lugarDeLaLuna()),
      arco: [px(this.enElArco(0)), px(this.enElArco(1))],
      cabo: px(this.cabo),
      anclas: this.anclas.map((a) => ({ nudo: a.nudo, ...px(a) })),
      transicion: this.transicion?.u ?? null,
      s,
    };
  }
}
export { PLOP };
