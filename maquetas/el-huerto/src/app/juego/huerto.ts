/* The garden: six plants that are pulled out with the finger. */
import { signal } from '@angular/core';
import { SEMILLAS, type Foto, type Motor, type Suceso } from '../motor/motor';
import {
  VERSIONES_DEL_HUERTO,
  type NudoDelHuerto,
  type Planta,
  type Semilla,
} from '../motor/huerto.versiones';
import type { Cuadro, PoseDeCuerpo } from './componer';
import { Juego, PLOP, type Anotar, type Ctx, type Lugar } from './juego';
import {
  avanzar,
  azar,
  elastico,
  limitar,
  mezclar,
  muelle,
  suave,
  tramo,
  type Muelle,
} from './muelle';
import { AGUANTE, ALTO, ESCALA_POR_TAMANO, SUELTA, pintarPlanta, type Tension } from './plantas';
import { pintarNudo, pintarSoga, type Punto } from './soga';

export const PUESTOS = 6;
export const FILA: readonly Planta[] = [
  'rábano',
  'lechuga',
  'lechuga',
  'zanahoria',
  'papa',
  'tomate',
];
/** The numbers of the tags do not follow the row: they belong to the plant. */
export const NUMEROS: Readonly<Record<string, readonly number[]>> = {
  rábano: [31],
  lechuga: [12, 47],
  zanahoria: [8],
  papa: [25],
  tomate: [60],
};
const COSAS: Readonly<Record<NudoDelHuerto, string>> = {
  estaca: 'la estaca',
  sobre: 'el sobre',
  tallo: 'el tallo',
  etiqueta: 'la etiqueta',
};

/** How big it is on its packet, and where its foot goes, so that it never touches the name. */
const ICONO: Readonly<Record<string, readonly [number, number]>> = {
  rábano: [0.24, -3],
  lechuga: [0.34, 2],
  zanahoria: [0.2, -4],
  papa: [0.23, -5],
  tomate: [0.22, 3],
  cebolla: [0.24, 2],
  maíz: [0.2, 4],
};

export interface Sobre {
  readonly tipo: Planta;
  readonly x: Muelle;
  readonly y: Muelle;
  readonly gira: Muelle;
  casa: Punto;
  /** Where it goes to be the sign of its plant. */
  vuelo: { u: number; de: Punto; a: Punto } | null;
  dado: boolean;
}
interface Grano {
  u: number;
  readonly de: Punto;
  readonly a: Punto;
}
export interface Tirando {
  readonly cuerpo: string;
  readonly lugar: number;
  readonly id: number;
  readonly tipo: string;
  readonly sena: number;
  readonly tamano: number;
  readonly inicio: Punto;
  readonly desde: number;
  /** The keyboard pulls in tugs. */
  tecla: number;
  fuerza: number;
}
export interface Fuera {
  readonly tipo: string;
  readonly sena: number;
  readonly tamano: number;
  readonly agarre: number;
  readonly dx: number;
  readonly x: Muelle;
  readonly y: Muelle;
  readonly gira: Muelle;
  readonly salto: Muelle;
}
export interface Caida {
  readonly tipo: string;
  readonly sena: number;
  readonly escala: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gira: number;
  vg: number;
  chica: number;
  piso: number;
  /** How far to the front it falls, where there is a front. */
  readonly hondo: number;
  acuesta: number;
  quieta: boolean;
  alfa: number;
  seVa: boolean;
  /** Where it lies, if the ground can turn. */
  suelo?: Punto;
}
export const sobresDe = (tipos: readonly Planta[]): Sobre[] =>
  tipos.map((tipo) => ({
    tipo,
    x: muelle(0, 260, 20),
    y: muelle(900, 200, 17),
    gira: muelle(0, 170, 9),
    casa: { x: 0, y: 0 },
    vuelo: null,
    dado: false,
  }));

export class Huerto extends Juego<Semilla, NudoDelHuerto> {
  readonly sembrando = signal(true);

  protected celda = 57;
  protected x0 = 8;
  protected piso = 282;
  protected orden: Planta[] = [];
  protected original: readonly Semilla[] = [];
  protected sobres: Sobre[] = [];
  protected enMano: Sobre | null = null;
  protected granos: Grano[] = [];
  protected tirando: Tirando | null = null;
  protected fuera: Fuera | null = null;
  protected caidas: Caida[] = [];
  protected primera = true;
  protected ultima = -1;
  protected siguiente = 71;
  protected dijoLaLinea = false;
  protected arranques = 0;
  protected readonly bulto = Array.from({ length: PUESTOS }, () => muelle(0, 260, 11));
  protected antes: Punto = { x: 0, y: 0 };
  protected pistaDePlanta = 0;

  constructor(motor: Motor, lienzo: HTMLCanvasElement, anotar: Anotar) {
    super(
      motor,
      lienzo,
      (['estaca', 'sobre', 'tallo', 'etiqueta'] as const).map((nudo) => ({
        nudo,
        cosa: COSAS[nudo],
        ...VERSIONES_DEL_HUERTO[nudo],
      })),
      'huerto',
      SEMILLAS,
      anotar,
      true,
    );
    this.sobres = sobresDe(['lechuga', 'zanahoria', 'papa', 'tomate']);
  }

  override empezar(): void {
    super.empezar();
    this.alEmpezar();
  }
  /** The first one falls by itself: it is how one sees what the packets are for. */
  protected alEmpezar(): void {
    window.setTimeout(() => this.sembrar('rábano', { x: this.W / 2, y: -20 }), 550);
  }

  // ---- sowing

  protected xDe(lugar: number): number {
    return this.x0 + this.celda * (lugar + 0.5);
  }

  protected pisoDe(lugar: number): number;
  protected pisoDe(): number {
    return this.piso;
  }
  protected lugarDelSobre(lugar: number): Punto {
    return { x: this.xDe(lugar), y: this.piso + 48 };
  }

  protected sembrar(tipo: Planta, desde: Punto): void {
    for (const id of NUMEROS[tipo]!) {
      const lugar = this.lista.length;
      if (lugar >= PUESTOS) return;
      this.granos.push({
        u: -0.12 * (lugar % 2),
        de: desde,
        a: { x: this.xDe(lugar), y: this.pisoDe(lugar) },
      });
      this.orden.push(tipo);
      this.suceder({ que: 'entra', dato: { id, tipo, agua: 0 }, donde: 'atras' }, 0, 0.95);
    }
    if (this.lista.length === PUESTOS) this.terminarDeSembrar();
  }
  protected terminarDeSembrar(): void {
    this.original = this.lista;
    this.asentar();
    this.anotar('siembra', { orden: this.orden });
    window.setTimeout(() => {
      this.sembrando.set(false);
      // All of them at once, one after the other.
      this.foto.forEach((p, i) =>
        window.setTimeout(() => {
          const f = this.fisica(p.cuerpo);
          f.ty.v = -230;
          f.aplaste.v = 3;
          this.despertar();
        }, i * 75),
      );
      this.hayLuna.set(true);
      this.avisarLugares();
      this.despertar();
    }, 850);
  }

  darSobre(i: number): void {
    const libres = this.sobres.filter((s) => !s.dado),
      s = libres[i];
    if (!s) return;
    s.dado = true;
    s.vuelo = { u: 0, de: { x: s.x.x, y: s.y.x }, a: this.lugarDelSobre(this.lista.length) };
    this.sembrar(s.tipo, { x: s.x.x, y: s.y.x - 26 });
    this.acomodarSobres();
    this.avisarLugares();
  }
  protected acomodarSobres(): void {
    const libres = this.sobres.filter((s) => !s.dado),
      paso = Math.min(84, (this.W - 20) / 4);
    libres.forEach((s, i) => {
      s.casa = { x: this.W / 2 + (i - (libres.length - 1) / 2) * paso, y: this.H - 128 };
      if (!s.x.x) s.x.x = s.casa.x;
      if (s !== this.enMano) {
        s.x.meta = s.casa.x;
        s.y.meta = s.casa.y;
      }
    });
  }

  /** An empty hole that is touched gets the seed that is missing. */
  resembrar(hoyo?: number): void;
  resembrar(): void {
    if (this.sembrando() || !this.esDeDia || this.fotoDelDia().length >= PUESTOS) return;
    this.cerrarLaNoche();
    const { id, tipo } = this.queFalta();
    const lugar = this.lista.length;
    this.granos.push({
      u: 0,
      de: { x: this.xDe(lugar), y: this.pisoDe(lugar) - 150 },
      a: { x: this.xDe(lugar), y: this.pisoDe(lugar) },
    });
    this.anotar('resiembra', { tipo });
    this.suceder({ que: 'entra', dato: { id, tipo, agua: 0 }, donde: 'atras' }, 0, 0.95);
  }
  protected queFalta(extras: readonly Planta[] = []): { id: number; tipo: Planta } {
    const hay = (t: Planta): number => this.lista.filter((p) => p.tipo === t).length,
      tipo =
        FILA.find((t) => hay(t) < FILA.filter((x) => x === t).length) ??
        extras.find((t) => !hay(t)) ??
        'rábano';
    return { id: this.numeroPara(tipo, this.lista), tipo };
  }
  /** There are two kinds of lettuce, and it is told by the number: that they are never the same. */
  protected numeroPara(tipo: Planta, lista: readonly Semilla[]): number {
    const id = this.siguiente++,
      otra = lista.find((p) => p.tipo === tipo);
    return otra && id % 2 === otra.id % 2 ? this.siguiente++ : id;
  }

  protected deNuevo(): readonly Semilla[] {
    return this.original.map((p) => ({ ...p, agua: 0 }));
  }

  // ---- the night

  protected sucesosDeLaNoche(): { sucesos: readonly Suceso<Semilla>[]; crece: boolean } {
    if (this.primera)
      return { crece: true, sucesos: [{ que: 'llueve' }, { que: 'llueve' }, { que: 'llueve' }] };
    const l = this.lista,
      sucesos: Suceso<Semilla>[] = [];
    let queda = l;
    if (l.length) {
      const k = this.cualArrancan(l);
      this.ultima = l[k]!.id;
      sucesos.push({ que: 'sale', id: l[k]!.id });
      queda = l.filter((_, i) => i !== k);
    }
    // If everything is a sprout, the rain comes first: with sprouts, nobody sees which one is gone.
    if (this.fotoDelDia().every((p) => p.tamano === 0)) sucesos.unshift({ que: 'llueve' });
    else sucesos.push({ que: 'llueve' });
    // It sprouts at the tip: in front, it would put back in its place what the pull had moved.
    const extra: readonly Planta[] = this.intento % 2 ? ['maíz', 'cebolla'] : ['cebolla', 'maíz'],
      // Of a kind that is not there. With one of every other kind, what is missing is a lettuce.
      tipo =
        [...extra, ...FILA.filter((t) => t !== 'lechuga')].find(
          (t) => !queda.some((p) => p.tipo === t),
        ) ?? 'lechuga';
    sucesos.push({
      que: 'entra',
      donde: 'atras',
      dato: { id: this.numeroPara(tipo, queda), tipo, agua: 0 },
    });
    return { sucesos, crece: false };
  }
  /** Another one each time: what came out right by chance falls on the next. */
  protected cualArrancan(l: readonly Semilla[]): number {
    const lechugas = l.flatMap((p, i) => (p.tipo === 'lechuga' ? [i] : []));
    if (this.intento === 0) {
      if (l[0]!.tipo !== 'lechuga' || lechugas.length < 2) return 0;
      const k = l.findIndex((p) => p.tipo !== 'lechuga');
      return k < 0 ? 0 : k;
    }
    if (this.intento === 1 && lechugas.length > 1) return lechugas[0]!;
    const otras = l.flatMap((p, i) => (p.id !== this.ultima ? [i] : []));
    return otras.length ? otras[Math.floor(Math.random() * otras.length)]! : 0;
  }

  protected amanecer(foto: Foto): void {
    if (this.primera) this.primera = false;
    if (!this.dijoLaLinea && foto.some((p) => p.nombre === 'lechuga' && p.tipo !== 'lechuga')) {
      this.dijoLaLinea = true;
      this.linea.set('Esa lechuga está muy rara.');
      this.anotar('línea');
    }
  }

  // ---- the hand

  protected escalaDe(tamano: number): number {
    return ESCALA_POR_TAMANO(tamano) * limitar(this.celda / 60, 0.9, 1.35);
  }
  protected lugarEn(p: Punto): number | null {
    const i = Math.floor((p.x - this.x0) / this.celda);
    return i >= 0 && i < PUESTOS && p.y > this.pisoDe(i) - 118 && p.y < this.pisoDe(i) + 98
      ? i
      : null;
  }
  protected puedeTocar(p: Punto): boolean {
    if (this.sembrando()) return this.sobreEn(p) !== null;
    return this.lugarEn(p) !== null;
  }
  protected sobreEn(p: Punto): Sobre | null {
    const lejos = (s: Sobre): number => Math.abs(p.x - s.x.x);
    return (
      this.sobres
        .filter((s) => !s.dado && lejos(s) < 40 && Math.abs(p.y - s.y.x) < 48)
        .sort((a, b) => lejos(a) - lejos(b))[0] ?? null
    );
  }

  protected tocarFrente(p: Punto): boolean {
    this.antes = p;
    if (this.sembrando()) {
      const s = this.sobreEn(p);
      if (!s) return false;
      this.enMano = s;
      this.antes = { x: s.x.x - p.x, y: s.y.x - p.y };
      s.gira.v = 5;
      return true;
    }
    const lugar = this.lugarEn(p);
    if (lugar === null) return false;
    const q = this.fotoVisible()[lugar];
    if (!q) {
      this.resembrar();
      return false;
    }
    this.elegir(lugar);
    if (!this.esDeDia) {
      this.mecer(lugar, q, p);
      return false;
    }
    this.agarrar(lugar, q, p);
    return true;
  }
  /** In the dark it sways and it does not come off. The moon stirs: it is what has to be moved. */
  protected mecer(lugar: number, q: Foto[number], p: Punto): void {
    this.fisica(q.cuerpo).balanceo.v += (p.x < this.xDe(lugar) ? 1 : -1) * 5;
    this.brinco.v = 70;
    this.anotar('toca a oscuras');
  }
  /** The earth that rises round the one that is pulled. */
  protected bultoDe(lugar: number): Muelle {
    return this.bulto[lugar]!;
  }
  /** How much one of them feels what happens to another: with the sign of its side, and 1 for the ones next to it. */
  protected empuje(_foto: Foto, i: number, lugar: number): number {
    return 1 / (i - lugar);
  }
  protected agarrar(lugar: number, q: Foto[number], inicio: Punto): void {
    this.soltarPlanta();
    this.tirando = {
      cuerpo: q.cuerpo,
      lugar,
      id: q.id,
      tipo: q.tipo,
      sena: q.sena,
      tamano: q.tamano,
      inicio,
      desde: this.reloj,
      tecla: 0,
      fuerza: 0,
    };
    const f = this.fisica(q.cuerpo),
      alto = (ALTO[q.tipo] ?? 60) * this.escalaDe(q.tamano);
    f.agarre = limitar(this.pisoDe(lugar) - inicio.y, alto * 0.45, alto * 0.95);
    Object.assign(f.tx, { k: 900, d: 46 });
    Object.assign(f.ty, { k: 900, d: 46 });
    f.aplaste.v += 1.6;
  }

  /** One tug with the keyboard. */
  tironDeTecla(lugar: number): void {
    if (this.sembrando() || !this.esDeDia || this.fuera || this.agarra !== 'nada') return;
    const q = this.fotoDelDia()[lugar];
    if (!q) return;
    this.elegir(lugar);
    if (this.tirando?.cuerpo !== q.cuerpo) {
      this.agarrar(lugar, q, { x: this.xDe(lugar), y: this.pisoDe(lugar) - 30 });
    }
    this.tirando!.tecla = Math.min(1.2, this.tirando!.tecla + 0.46);
    this.despertar();
  }

  protected arrastrarFrente(p: Punto): void {
    if (this.enMano) {
      this.enMano.x.meta = p.x + this.antes.x;
      this.enMano.y.meta = p.y + this.antes.y;
    }
  }

  protected soltarFrente(cancelado = false): void {
    const s = this.enMano;
    if (s) {
      this.enMano = null;
      if (cancelado) return this.acomodarSobres();
      const lejos = Math.hypot(s.x.meta - s.casa.x, s.y.meta - s.casa.y);
      if (lejos < 12 || s.y.meta < this.piso + 110)
        this.darSobre(this.sobres.filter((x) => !x.dado).indexOf(s));
      else this.acomodarSobres();
      return;
    }
    // The keyboard may have one in the air while the finger holds another one.
    if (this.fuera) this.dejarCaer(this.fuera);
    if (this.tirando) {
      const t = this.tirando,
        d = Math.hypot(this.dedo.x - t.inicio.x, this.dedo.y - t.inicio.y);
      this.soltarPlanta();
      if (cancelado) return;
      if (d < 7) {
        // Touched, it stretches by itself and comes back: it is of rubber.
        this.fisica(t.cuerpo).ty.v = -430;
        this.anotar('toca');
      } else this.anotar('suelta', { fuerza: +t.fuerza.toFixed(2) });
    }
  }
  protected soltarPlanta(): void {
    if (!this.tirando) return;
    const f = this.fisica(this.tirando.cuerpo);
    Object.assign(f.tx, { meta: 0, k: 300, d: 11 });
    Object.assign(f.ty, { meta: 0, k: 300, d: 11 });
    // The ones next to it were leaning with the pull.
    for (const otra of this.fisicas.values()) otra.balanceo.meta = 0;
    this.bultoDe(this.tirando.lugar).meta = 0;
    this.tirando = null;
  }

  protected tirar(t: Tirando, dt: number): void {
    const f = this.fisica(t.cuerpo),
      aguante = AGUANTE[t.tipo]!,
      e = this.escalaDe(t.tamano),
      chica = tramo(t.tamano, 0, 2),
      tope = Math.min(mezclar(46, aguante.dedo, chica), Math.max(40, (t.inicio.y - 12) * 0.86)),
      conTecla = t.tecla > 0,
      dx = conTecla ? 0 : this.dedo.x - t.inicio.x,
      dy = conTecla ? -t.tecla * tope : this.dedo.y - t.inicio.y;
    if (conTecla) {
      t.tecla -= dt * 0.42;
      if (t.tecla <= 0) {
        this.soltarPlanta();
        return;
      }
    }
    const sube = Math.max(0, -dy);
    t.fuerza = Math.hypot(dx * 0.5, sube) / tope;
    const cede = aguante.cede * e,
      // The long ones let go in small jerks.
      pasos = cede > 40 * e ? 9 : 3,
      r = Math.min(1, t.fuerza) * pasos,
      sale = (Math.floor(r) + suave(r % 1) ** 2) / pasos;
    f.raiz = cede * sale;
    f.tx.meta = elastico(dx, 78);
    f.ty.meta =
      dy > 0 ? elastico(dy, 24) : -(f.raiz * 0.86 + elastico(sube, cede > 40 * e ? 70 : 120));
    if (t.fuerza > 0.55 && !this.calma)
      f.tx.meta += Math.sin(this.reloj * 74) * (t.fuerza - 0.55) * 5;
    this.bultoDe(t.lugar).meta = Math.min(1, t.fuerza);
    const foto = this.fotoDelDia();
    foto.forEach((p, i) => {
      if (i === t.lugar) return;
      // The ones next to it feel the pull.
      const e = this.empuje(foto, i, t.lugar);
      if (Math.abs(e) > 0.7)
        this.fisica(p.cuerpo).balanceo.meta = Math.sign(e) * -0.09 * Math.min(1, t.fuerza);
    });
    if (t.fuerza >= 1) this.plop(t, f);
  }

  protected plop(t: Tirando, f: { tx: Muelle; ty: Muelle; raiz: number; agarre: number }): void {
    const x = this.xDe(t.lugar),
      piso = this.pisoDe(t.lugar),
      conTecla = t.tecla > 0,
      foto = this.fotoDelDia();
    this.fuera = {
      tipo: t.tipo,
      sena: t.sena,
      tamano: t.tamano,
      agarre: f.agarre,
      dx: conTecla ? 0 : (t.inicio.x - x) * 0.3,
      x: muelle(x + f.tx.x, 460, 20),
      y: muelle(piso + f.ty.x, 460, 20),
      gira: muelle(0, 60, 4.4),
      salto: muelle(1.16, 300, 11),
    };
    this.fuera.salto.meta = 1;
    this.fuera.y.v = -520;
    this.fuera.gira.v = (Math.random() - 0.5) * 5 - (f.tx.x / 60) * 3;
    for (const p of foto) if (p.cuerpo !== t.cuerpo) this.fisica(p.cuerpo).balanceo.meta = 0;
    this.fisicas.delete(t.cuerpo);
    this.tirando = null;
    this.bultoDe(t.lugar).meta = 0;
    this.bultoDe(t.lugar).v = 9;
    if (!this.calma) {
      this.golpe.v = 62;
      foto.forEach((p, i) => {
        if (i === t.lugar) return;
        const e = this.empuje(foto, i, t.lugar),
          b = this.fisica(p.cuerpo);
        b.balanceo.v += 5.4 * e;
        b.ty.v -= 150 * Math.abs(e);
      });
    }
    this.mota(x, piso - 2, 18, 260);
    this.vibrar(24);
    this.arranques++;
    this.anotar('arranca', {
      nudo: this.nudo(),
      tipo: t.tipo,
      lugar: t.lugar,
      van: this.arranques,
    });
    this.suceder({ que: 'sale', id: t.id }, PLOP, this.duraElArranque, t.cuerpo);
    if (conTecla) {
      const fuera = this.fuera;
      fuera.x.meta = x;
      fuera.y.meta = piso - 60;
      window.setTimeout(() => {
        if (this.fuera === fuera) this.dejarCaer(fuera);
        this.despertar();
      }, 420);
    }
  }

  protected readonly duraElArranque: number = 1.55;
  /** The height at which it stops, for who falls there and that far to the front. */
  protected dondeCae(x: number, hondo: number): number;
  protected dondeCae(): number {
    return this.piso + 116 + Math.random() * 12;
  }
  protected dejarCaer(f: Fuera): void {
    const hondo = Math.random(),
      lado = f.gira.x + f.x.v * 0.002 >= 0 ? 1 : -1;
    this.caidas.push({
      tipo: f.tipo,
      sena: f.sena,
      escala: this.escalaDe(f.tamano),
      x: f.x.x,
      y: f.y.x,
      vx: limitar(f.x.v, -900, 900),
      vy: limitar(f.y.v, -900, 500),
      gira: f.gira.x,
      vg: lado * 2.4 + f.x.v * 0.004,
      chica: 1,
      hondo,
      piso: this.dondeCae(f.x.x, hondo),
      acuesta: lado * (1.32 + Math.random() * 0.3),
      quieta: false,
      alfa: 1,
      seVa: false,
    });
    const vivas = this.caidas.filter((c) => !c.seVa);
    if (vivas.length > 8) vivas[0]!.seVa = true;
    this.fuera = null;
  }

  // ---- what moves by itself

  protected colocarMundo(): void {
    this.celda = Math.min((this.W - 14) / PUESTOS, 96);
    this.x0 = this.W / 2 - (this.celda * PUESTOS) / 2;
    this.piso = limitar(this.H * 0.44, 190, this.H - 344);
    this.acomodarSobres();
  }

  protected moverMundo(dt: number): boolean {
    let vivo = false;
    if (this.tirando) {
      this.tirar(this.tirando, dt);
      vivo = true;
    }
    const f = this.fuera;
    if (f) {
      if (this.agarra === 'mundo') {
        f.x.meta = this.dedo.x - f.dx;
        f.y.meta = this.dedo.y + f.agarre;
        f.gira.v -= limitar(f.x.v, -1400, 1400) * dt * 0.05;
      }
      for (const m of [f.x, f.y, f.gira, f.salto]) avanzar(m, dt);
      vivo = true;
    }
    for (const c of this.caidas) {
      if (c.seVa) {
        c.alfa -= dt * 1.6;
        vivo = true;
      }
      if (c.quieta) continue;
      vivo = true;
      c.vy += 2300 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.gira += c.vg * dt;
      c.chica = mezclar(c.chica, 0.62, 1 - Math.exp(-dt * 6));
      if (this.hayParedes && (c.x < 22 || c.x > this.W - 22)) {
        c.x = limitar(c.x, 22, this.W - 22);
        c.vx *= -0.4;
      }
      if (c.y > c.piso) {
        c.y = c.piso;
        if (c.vy > 260) this.mota(c.x, c.piso, 5, 110);
        c.vy *= -0.3;
        c.vx *= 0.55;
        c.vg = (c.acuesta - c.gira) * 9;
        if (Math.abs(c.vy) < 60) {
          c.vy = 0;
          c.gira = mezclar(c.gira, c.acuesta, 1 - Math.exp(-dt * 16));
          if (Math.abs(c.gira - c.acuesta) < 0.02 && Math.abs(c.vx) < 6) c.quieta = true;
        }
      }
    }
    this.caidas = this.caidas.filter((c) => c.alfa > 0);
    for (const m of this.bulto) if (avanzar(m, dt)) vivo = true;
    for (const s of this.sobres) {
      if (s.vuelo) {
        s.vuelo.u += dt / 0.36;
        if (s.vuelo.u >= 1) s.vuelo = null;
        vivo = true;
      }
      if (!s.dado) for (const m of [s.x, s.y, s.gira]) if (avanzar(m, dt)) vivo = true;
    }
    this.granos = this.granos.filter((g) => {
      g.u += dt / 0.32;
      if (g.u >= 1) this.mota(g.a.x, g.a.y, 4, 90);
      return g.u < 1;
    });
    if (this.granos.length) vivo = true;
    if (!vivo) this.pistaDeLaPlanta();
    return vivo;
  }

  /** If nobody has pulled one, one of them stretches by itself, as if it was stretching its back. */
  protected pistaDeLaPlanta(): void {
    clearTimeout(this.pistaDePlanta);
    if (this.arranques || this.primera || this.calma || this.dorso() || this.pistasDePlanta >= 3)
      return;
    this.pistaDePlanta = window.setTimeout(() => {
      const p = this.fotoDelDia()[this.pistasDePlanta % 3];
      if (!p || !this.esDeDia || this.agarra !== 'nada' || this.arranques) return;
      this.pistasDePlanta++;
      this.anotar('pista', { que: 'planta' });
      this.fisica(p.cuerpo).ty.v = -430;
      this.despertar();
    }, 4600);
  }
  protected pistasDePlanta = 0;
  /** What falls stays inside the screen. */
  protected readonly hayParedes: boolean = true;

  protected llegaElPulso(): void {
    const p = this.foto[this.elegido ?? 0];
    if (!p) return;
    const f = this.fisica(p.cuerpo);
    f.balanceo.v += 5;
    f.ty.v -= 200;
  }

  // ---- the drawing

  protected centroDe(lugar: number): Punto {
    return { x: this.xDe(lugar), y: this.pisoDe(lugar) };
  }

  /** A plant on which nothing pulls is a picture. */
  protected planta(
    ctx: Ctx,
    tipo: string,
    sena: number,
    e: number,
    t: Tension,
    raizCorta = false,
  ): void {
    if (t !== SUELTA) return pintarPlanta(ctx, tipo, sena, e, t, raizCorta);
    const alto = 112 * e,
      raiz = (raizCorta ? 58 : 156) * e;
    this.estampas.poner(
      ctx,
      'planta ' + tipo + sena + ' ' + e.toFixed(3) + raizCorta,
      [-46 * e, -alto, 92 * e, alto + raiz],
      this.fino,
      (c) => pintarPlanta(c, tipo, sena, e, SUELTA, raizCorta),
    );
  }

  protected tension(p: PoseDeCuerpo, e: number): Tension {
    const f = this.fisicas.get(p.cuerpo),
      alto = (ALTO[p.tipo] ?? 60) * e;
    if (p.estira > 0) {
      const t = p.estira ** 1.6;
      return {
        tx: Math.sin(p.estira * 24) * 1.6 * p.estira,
        ty: -58 * t,
        agarre: alto * 0.8,
        raiz: AGUANTE[p.tipo]!.cede * e * 0.5 * t,
        balanceo: 0,
        aplaste: 0,
      };
    }
    if (!f) return SUELTA;
    const raiz = this.tirando?.cuerpo === p.cuerpo ? f.raiz : 0;
    return {
      tx: f.tx.x,
      ty: f.ty.x,
      agarre: this.tirando?.cuerpo === p.cuerpo ? f.agarre : alto * 0.8,
      raiz,
      balanceo: f.balanceo.x,
      aplaste: f.aplaste.x * 0.3,
    };
  }

  protected pintarFrente(ctx: Ctx, cuadro: Cuadro): void {
    const { W, H, piso, n } = this,
      cielo = ctx.createLinearGradient(0, 0, 0, piso);
    cielo.addColorStop(0, '#dfe1e1');
    cielo.addColorStop(1, '#f3f1ec');
    ctx.fillStyle = cielo;
    // It goes past the borders: when it turns round, it is seen from further away.
    ctx.fillRect(-W, -H, W * 3, piso + H);
    ctx.fillStyle = '#d3d2cc';
    ctx.beginPath();
    ctx.moveTo(-W, piso);
    for (let i = -12; i <= 24; i++)
      ctx.lineTo((W / 12) * i, piso - 26 - Math.sin(i * 0.9 + 0.6) * 9 - Math.sin(i * 0.37) * 6);
    ctx.lineTo(W * 2, piso);
    ctx.fill();

    const cuerpos = [...cuadro.cuerpos].sort((a, b) => a.lugar - b.lugar);
    for (const p of cuerpos) {
      const e = this.escalaDe(p.tamano) * p.escala;
      ctx.save();
      ctx.translate(this.xDe(p.lugar), piso - p.alza + (1 - Math.min(1, p.escala)) * 9);
      // The ones that grow change in every frame: they are not kept.
      if (p.escala === 1 && p.tamano % 1 === 0)
        this.planta(ctx, p.tipo, p.sena, e, this.tension(p, e));
      else pintarPlanta(ctx, p.tipo, p.sena, e, this.tension(p, e));
      ctx.restore();
    }

    // The ground covers the roots.
    const tierra = ctx.createLinearGradient(0, piso, 0, piso + 150);
    tierra.addColorStop(0, '#a9a49a');
    tierra.addColorStop(1, '#c9c5bc');
    ctx.fillStyle = tierra;
    ctx.fillRect(-W, piso, W * 3, H * 2);
    ctx.fillStyle = '#989389';
    ctx.fillRect(-W, piso, W * 3, 2);
    for (let i = 0; i < PUESTOS; i++) {
      const x = this.xDe(i),
        b = this.bulto[i]!.x,
        aqui = cuerpos.filter((p) => Math.abs(p.lugar - i) < 0.5),
        lleno = Math.min(
          1,
          aqui.reduce((s, p) => s + p.escala, 0),
        );
      ctx.save();
      ctx.translate(x, piso + 1);
      if (lleno < 0.98) {
        ctx.beginPath();
        ctx.ellipse(0, 3, 15, 5.5, 0, 0, 7);
        ctx.fillStyle = 'rgba(82,77,70,' + 0.75 * (1 - lleno) + ')';
        ctx.fill();
      }
      const alto = (6 + 7 * Math.max(-0.4, b)) * (0.35 + 0.65 * lleno),
        ancho = 22 + 3 * b;
      if (lleno > 0.02) {
        ctx.beginPath();
        ctx.moveTo(-ancho, 5);
        ctx.quadraticCurveTo(-ancho * 0.6, -alto, 0, -alto * 0.72);
        ctx.quadraticCurveTo(ancho * 0.6, -alto, ancho, 5);
        ctx.quadraticCurveTo(0, 12, -ancho, 5);
        ctx.fillStyle = '#9b958a';
        ctx.fill();
        ctx.strokeStyle = '#6f6a61';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      if (b > 0.18) {
        ctx.strokeStyle = 'rgba(66,61,54,' + Math.min(0.9, b) + ')';
        ctx.lineWidth = 1.5;
        for (const a of [-2.7, -2.1, -0.95, -0.4, 0.3, 2.85]) {
          const l = 12 + 24 * b * (0.7 + azar(a * 9 + i) * 0.6);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 9, 2 - Math.sin(a) * 2);
          ctx.lineTo(Math.cos(a) * l * 0.6 + 2, 4 - Math.sin(a) * l * 0.16);
          ctx.lineTo(Math.cos(a) * l, 5 - Math.sin(a) * l * 0.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    for (let i = 0; i < PUESTOS; i++)
      this.estaca(ctx, this.xDe(i) - this.celda * 0.36, piso + 3, i, 1);
    for (const d of cuadro.datos) {
      ctx.save();
      ctx.globalAlpha *= d.alfa;
      ctx.translate(this.xDe(d.lugar), piso + 47 - d.alza);
      this.sobre(ctx, d.nombre, d.id, Math.min(this.celda - 6, 66), true);
      ctx.restore();
    }
    for (const p of cuerpos) this.sogaDeLaFila(ctx, p, cuadro, 0);

    // By day it is in the hand.
    const s = this.noche && cuadro.saliente;
    if (s) {
      const e = this.escalaDe(s.puesto.tamano);
      ctx.save();
      ctx.globalAlpha = 1 - s.f ** 2;
      ctx.translate(this.xDe(s.lugar) + Math.sin(s.f * 5) * 9, piso - 58 - suave(s.f) * 170);
      ctx.rotate(Math.sin(s.f * 7) * 0.22);
      pintarPlanta(ctx, s.puesto.tipo, s.puesto.sena, e);
      ctx.restore();
    }
    for (const c of this.caidas) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.alfa);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.gira);
      ctx.scale(c.chica, c.chica);
      this.planta(ctx, c.tipo, c.sena, c.escala, SUELTA, true);
      ctx.restore();
    }
    this.pintarMotas(ctx, piso + 140);
    if (n > 0.01) this.oscurecer(ctx, n);
    if (cuadro.lluvia > 0) this.llover(ctx, cuadro.lluvia);
    if (this.brilla > 0 && this.elegido !== null) {
      const p = cuerpos.find((q) => Math.round(q.lugar) === this.elegido);
      if (p) this.sogaDeLaFila(ctx, p, cuadro, Math.min(1, this.brilla * 1.6));
    }
    this.pintarSobresDeLaMano(ctx);
    const f = this.fuera;
    if (f) {
      const e = this.escalaDe(f.tamano) * f.salto.x;
      ctx.save();
      ctx.translate(f.x.x, f.y.x - f.agarre);
      ctx.rotate(f.gira.x);
      ctx.translate(0, f.agarre);
      pintarPlanta(ctx, f.tipo, f.sena, e, { ...SUELTA, balanceo: -f.gira.x * 0.5 });
      ctx.restore();
    }
  }

  protected sogaDeLaFila(ctx: Ctx, p: PoseDeCuerpo, cuadro: Cuadro, brillo: number): void {
    const { piso, celda } = this,
      x = this.xDe(p.lugar),
      dato = cuadro.datos.find((d) => d.id === p.dato),
      xd = dato ? this.xDe(dato.lugar) : x,
      pie = { x, y: piso + 7 - p.alza },
      nudo = this.nudo();
    // The knot already changed, and the old bodies are still going away: they have no rope.
    if (this.vieneDeOtroNudo(cuadro, p)) return;
    ctx.save();
    ctx.globalAlpha *=
      Math.min(1, p.escala) * (nudo === 'sobre' || nudo === 'etiqueta' ? (dato?.alfa ?? 0) : 1);
    let a: Punto, camino: Punto[], rx: number;
    if (nudo === 'estaca') {
      a = { x: this.xDe(Math.round(p.lugar)) - celda * 0.36, y: piso + 2 };
      camino = [pie, { x: (pie.x + a.x) / 2, y: piso + 15 }, a];
      rx = 5;
    } else if (nudo === 'sobre') {
      a = { x: xd, y: piso + 27 - (dato?.alza ?? 0) };
      camino = [pie, { x: (x + xd) / 2 + 7, y: piso + 18 }, a];
      rx = 7;
    } else if (nudo === 'tallo') {
      a = { x, y: piso - 4 - p.alza };
      camino = [pie, { x: x + 15, y: piso + 11 - p.alza }, { x: x + 15, y: piso - 3 - p.alza }, a];
      rx = 6;
    } else {
      const lado = Math.min(celda - 6, 66) / 2 + 1,
        alza = dato?.alza ?? 0;
      a = { x: xd - 10, y: piso + 84 - alza };
      camino = [
        pie,
        { x: x - 10, y: piso + 19 },
        { x: xd - lado, y: piso + 30 - alza },
        { x: xd - lado, y: piso + 68 - alza },
        a,
      ];
      rx = 4;
    }
    pintarSoga(ctx, camino, 3.6, brillo);
    pintarNudo(ctx, a, rx, 1, 2.6, brillo);
    ctx.restore();
  }
  protected estaca(ctx: Ctx, x: number, y: number, numero: number, e: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e, e);
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(5.5, -23);
    ctx.lineTo(5, 9);
    ctx.lineTo(0, 15);
    ctx.lineTo(-5, 9);
    ctx.closePath();
    ctx.fillStyle = '#8a8378';
    ctx.fill();
    ctx.strokeStyle = '#4d4840';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f7f4ee';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(numero), -0.3, -13.5);
    ctx.restore();
  }

  /** A seed packet, with its middle at 0, 0. As a sign, it has its stick and its tag. */
  protected sobre(ctx: Ctx, tipo: string, id: number | null, ancho: number, palo: boolean): void {
    this.estampas.poner(
      ctx,
      'sobre ' + tipo + ' ' + id + ' ' + ancho,
      [-ancho / 2 - 2, -34, ancho + 4, 82],
      this.fino * (id === null ? 1.7 : 1),
      (c) => this.dibujarSobre(c, tipo, id, ancho, palo),
    );
  }
  protected dibujarSobre(
    ctx: Ctx,
    tipo: string,
    id: number | null,
    ancho: number,
    palo: boolean,
  ): void {
    const alto = 42,
      m = ancho / 2;
    if (palo) {
      ctx.fillStyle = '#7d766b';
      ctx.fillRect(-2, -alto / 2 - 9, 4, alto + 16);
    }
    ctx.beginPath();
    ctx.roundRect(-m, -alto / 2, ancho, alto, 3);
    ctx.fillStyle = '#fbfaf6';
    ctx.fill();
    ctx.strokeStyle = '#6f6b64';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-m, -alto / 2 + 5);
    ctx.lineTo(m, -alto / 2 + 5);
    ctx.strokeStyle = '#c4bfb5';
    ctx.stroke();
    const [e, baja] = ICONO[tipo] ?? [0.22, 0];
    ctx.save();
    ctx.translate(0, baja);
    pintarPlanta(ctx, tipo, 0, e, SUELTA, true);
    ctx.restore();
    ctx.fillStyle = '#2f3234';
    ctx.font = '600 ' + (ancho > 56 ? 11.5 : 10.5) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(tipo, 0, alto / 2 - 4, ancho - 4);
    if (id !== null) {
      ctx.strokeStyle = '#6f6b64';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, alto / 2);
      ctx.lineTo(0, alto / 2 + 9);
      ctx.stroke();
      this.etiqueta(ctx, 0, alto / 2 + 16, id, 1);
    }
  }
  protected etiqueta(ctx: Ctx, x: number, y: number, id: number, e: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e, e);
    ctx.beginPath();
    ctx.moveTo(13, -7.5);
    ctx.lineTo(-9, -7.5);
    ctx.lineTo(-14.5, 0);
    ctx.lineTo(-9, 7.5);
    ctx.lineTo(13, 7.5);
    ctx.closePath();
    ctx.fillStyle = '#e8e3d8';
    ctx.fill();
    ctx.strokeStyle = '#6f6b64';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-9, 0, 1.8, 0, 7);
    ctx.stroke();
    ctx.fillStyle = '#2f3234';
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(id), 3.6, 0.6);
    ctx.restore();
  }

  /** The rain moves with the finger too: it is a function of where the moon is. */
  protected llover(ctx: Ctx, cuanta: number): void {
    const { W, piso } = this,
      t = this.calma ? 0 : this.avance * 34;
    ctx.save();
    ctx.globalAlpha = 0.62 * cuanta;
    ctx.strokeStyle = '#dfe6f5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const fin = piso + 6 + azar(i + 40) * 104,
        y = ((azar(i) + t * (0.8 + azar(i + 7) * 0.5)) % 1) * (fin + 30) - 30,
        x = azar(i + 90) * (W + 40) - y * 0.1;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2, y + 17);
    }
    ctx.stroke();
    ctx.restore();
  }

  protected tamanoDelSobre = 1;
  protected pintarSobresDeLaMano(ctx: Ctx): void {
    for (const g of this.granos) {
      if (g.u < 0) continue;
      const x = mezclar(g.de.x, g.a.x, g.u),
        y = mezclar(g.de.y, g.a.y, g.u ** 1.6) - Math.sin(Math.PI * g.u) * 60;
      ctx.beginPath();
      ctx.ellipse(x, y, 4.4, 3, g.u * 9, 0, 7);
      ctx.fillStyle = '#5c564c';
      ctx.fill();
    }
    for (const s of [...this.sobres].sort((a) => (a === this.enMano ? 1 : -1))) {
      if (s.dado && !s.vuelo) continue;
      const u = s.vuelo ? suave(s.vuelo.u) : 0,
        x = s.vuelo ? mezclar(s.vuelo.de.x, s.vuelo.a.x, u) : s.x.x,
        y = s.vuelo ? mezclar(s.vuelo.de.y, s.vuelo.a.y, u) : s.y.x,
        e = mezclar((s === this.enMano ? 1.62 : 1.48) * this.tamanoDelSobre, 1, u);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.vuelo ? -0.5 * Math.sin(Math.PI * u) : s.gira.x * 0.06);
      ctx.scale(e, e);
      if (!s.vuelo) {
        ctx.fillStyle = 'rgba(60,56,50,.2)';
        ctx.fillRect(-24, 20, 50, 5);
      }
      this.sobre(ctx, s.tipo, null, 52, false);
      ctx.restore();
    }
  }

  // ---- the other side

  protected get pisoD(): number {
    return Math.min(236 + Math.max(0, this.altoDelDorso - 432) * 0.55, this.altoDelDorso - 172);
  }
  protected get ancho(): number {
    return 116 * limitar(this.W / 360, 1, 1.5);
  }
  protected baseDeLaSoga(): Punto {
    return { x: this.W / 2, y: this.pisoD + 16 };
  }
  protected anclasDelDorso(): { nudo: NudoDelHuerto; x: number; y: number; rx: number }[] {
    const x = this.W / 2,
      y = this.pisoD,
      d = this.ancho;
    return [
      { nudo: 'estaca', x: x - d, y: y - 6, rx: 15 },
      { nudo: 'tallo', x, y: y - 12, rx: 15 },
      { nudo: 'sobre', x: x + d - 4, y: y - 86, rx: 43 },
      { nudo: 'etiqueta', x: x + d - 34, y: y + 56, rx: 12 },
    ];
  }

  protected pintarDorso(ctx: Ctx, cuadro: Cuadro): void {
    const { W, H, pisoD: y } = this,
      lugar = this.elegido ?? 0;
    ctx.fillStyle = '#e4dfd4';
    ctx.fillRect(-W, -60, W * 3, y + 80);
    ctx.fillStyle = 'rgba(120,112,98,.1)';
    for (let i = -2; i < W / 26 + 2; i++) ctx.fillRect(i * 26, -60, 12, y + 70);
    ctx.fillStyle = '#aaa498';
    ctx.fillRect(-W, y + 12, W * 3, H);
    ctx.fillStyle = '#8f897d';
    ctx.fillRect(-W, y + 12, W * 3, 2.5);
    for (const p of cuadro.cuerpos) {
      const x = W / 2 + (p.lugar - lugar) * W;
      if (Math.abs(x - W / 2) > W * 0.8) continue;
      // A sprout is also seen whole here: this is where one looks at its feet.
      const e =
          Math.max(1.25, 2 * ESCALA_POR_TAMANO(p.tamano)) *
          p.escala *
          (p.tipo === 'tomate' || p.tipo === 'maíz' ? 0.82 : 1),
        t = this.tension(p, e);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-W, -60, W * 3, y + 74);
      ctx.clip();
      ctx.translate(x, y + 12 - p.alza);
      if (p.tipo === 'lechuga' || p.tipo === 'papa') {
        this.tronco(ctx, p.escala);
        ctx.translate(0, -27 * p.escala);
      }
      pintarPlanta(ctx, p.tipo, p.sena, e, { ...t, tx: t.tx * 1.5, ty: t.ty * 1.5 });
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(W / 2 - 58, y + 26);
    ctx.quadraticCurveTo(W / 2 - 34, y + 3, W / 2, y + 6);
    ctx.quadraticCurveTo(W / 2 + 34, y + 3, W / 2 + 58, y + 26);
    ctx.quadraticCurveTo(W / 2, y + 40, W / 2 - 58, y + 26);
    ctx.fillStyle = '#9b958a';
    ctx.fill();
    ctx.strokeStyle = '#6f6a61';
    ctx.lineWidth = 2;
    ctx.stroke();
    // The stick of the packet, and the string of the tag.
    const s = this.anclasDelDorso().find((a) => a.nudo === 'sobre')!,
      t = this.anclasDelDorso().find((a) => a.nudo === 'etiqueta')!;
    ctx.fillStyle = '#7d766b';
    ctx.fillRect(s.x - 4, s.y - 40, 8, y + 26 - s.y + 40);
    ctx.strokeStyle = '#6f6b64';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.x + 24, s.y + 56);
    ctx.quadraticCurveTo(s.x + 32, t.y - 34, t.x + 40, t.y - 16);
    ctx.stroke();
  }

  /** The ones that are all leaves show the stem too: it is one of the places where the rope can go. */
  protected tronco(ctx: Ctx, e: number): void {
    ctx.beginPath();
    ctx.moveTo(-13 * e, 8);
    ctx.quadraticCurveTo(-8 * e, -12 * e, -10 * e, -40 * e);
    ctx.lineTo(10 * e, -40 * e);
    ctx.quadraticCurveTo(8 * e, -12 * e, 13 * e, 8);
    ctx.fillStyle = '#c3c8b8';
    ctx.fill();
    ctx.strokeStyle = '#43474a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  protected pintarAncla(ctx: Ctx, nudo: NudoDelHuerto, cuadro: Cuadro): void {
    const lugar = this.elegido ?? 0,
      d = [...cuadro.datos].sort(
        (a, b) => Math.abs(a.lugar - lugar) - Math.abs(b.lugar - lugar),
      )[0];
    if (nudo === 'estaca') this.estaca(ctx, 0, 0, lugar, 2.7);
    if (!d) return;
    if (nudo === 'sobre') {
      ctx.translate(0, 18);
      ctx.scale(1.72, 1.72);
      this.sobre(ctx, d.nombre, null, 50, false);
    }
    if (nudo === 'etiqueta') this.etiqueta(ctx, 23, 0, d.id, 2.5);
  }

  // ---- for the keyboard

  protected lugaresDelFrente(): readonly Lugar[] {
    if (this.sembrando())
      return this.sobres
        .filter((s) => !s.dado)
        .map((s) =>
          this.enPagina(
            'sobre',
            'Sembrar ' + (s.tipo === 'lechuga' ? 'dos lechugas' : s.tipo),
            s.casa.x - 39,
            s.casa.y - 34,
            78,
            68,
          ),
        );
    const foto = this.fotoDelDia();
    return Array.from({ length: PUESTOS }, (_, i) => {
      const p = foto[i],
        alto = this.pisoDe(i) - 84,
        x = this.xDe(i) - this.celda / 2;
      return p
        ? this.enPagina(
            'puesto',
            'Lugar ' +
              i +
              ': ' +
              p.nombre +
              (p.tipo === p.nombre ? '' : ', con cuerpo de ' + p.tipo),
            x,
            alto,
            this.celda,
            176,
          )
        : this.enPagina('hoyo', 'Lugar ' + i + ': vacío. Sembrar', x, alto + 60, this.celda, 60);
    });
  }
}
