/*
 * The garden on an island that floats, in 2.5D. Whoever plays chooses where each hole goes, and the camera goes round
 * with the finger. The place is of the seed: what Angular answers is which body is in each one.
 */
import type { Cuadro, DondeVa, PoseDeCuerpo, PoseDeDato, PoseDeEstaca } from '../componer';
import { Huerto, NUMEROS, sobresDe, type Fuera, type Sobre } from '../huerto';
import type { Ctx, Lugar } from '../juego';
import type { Foto, Suceso } from '../../motor/motor';
import { avanzar, azar, limitar, mezclar, muelle, suave, tramo, type Muelle } from '../muelle';
import { ALTO, ESCALA_POR_TAMANO, SUELTA, type Tension } from '../plantas';
import { pintarNudo, pintarSoga, type Punto } from '../soga';
import type { NudoDelHuerto, Planta, Semilla } from '../../motor/huerto.versiones';
import { Camara, K, tabla } from './camara';
import { Capa } from './capa';
import {
  lugarEnLaOrbita,
  orbitaPara,
  pintarCielo,
  pintarLunaDelante,
  pintarLunaDetras,
} from './cielo';
import { ASOMA, BOCA, pintarCopa, pintarEntera, pintarRaiz, tono } from './plantas';
import {
  camino,
  contorno,
  labrar,
  pintarCantero,
  pintarPasto,
  pintarRisco,
  redonda,
  type Labrada,
} from './suelo';

/** How much the signs turn away from the screen. */
const LADEO = 0.2,
  /** The bed is this much higher than the grass, and the grass goes this far past it. */
  CANTERO = 8,
  PASTO = 23,
  /** How many plants there can be at once, and how many holes can wait for one. */
  MAXIMO = 8,
  VACIOS = 4,
  /** Where the island is looked at from when it starts, and how much one touch of the buttons turns it. */
  DESDE = 0.32,
  CUARTO = Math.PI / 4,
  /** Less than this is a touch, and not a drag. */
  TOQUE = 8,
  EXTRAS: readonly Planta[] = ['cebolla', 'maíz'],
  /** The stones of the border: they tell which side is which. */
  PIEDRAS = [
    [0.5, 9],
    [0.63, 5.5],
    [2.62, 11],
    [4.4, 7],
  ] as const,
  /** Where the next one would go if nobody chooses: seen from the front, in halves of the bed. */
  SUGERIDOS = [
    [-0.5, -0.2],
    [0.06, -0.52],
    [0.6, -0.12],
    [-0.28, 0.4],
    [0.32, 0.46],
    [0.02, -0.02],
    [-0.8, 0.22],
    [0.82, 0.32],
    [-0.5, -0.72],
    [0.52, -0.68],
  ] as const;

interface Cosa {
  readonly d: number;
  readonly pinta: () => void;
}
interface Hoyo {
  readonly n: number;
  readonly x: number;
  readonly y: number;
  readonly abre: Muelle;
  readonly bulto: Muelle;
  cierra: boolean;
}
/** From where it is seen: `g` goes from 0, the whole island, to 1, the knot of one of them. */
interface Vista {
  readonly g: number;
  readonly abre: number;
  readonly cam: Camara;
  /** The signs and the stakes look at us: they only turn when the camera goes to see the knot. */
  readonly tablas: number;
  /** The one that is being looked at. */
  readonly suyo: Punto;
  /** From near, the island moves under it: although it is on the border, its sign and its stake have where to stand. */
  readonly suelo: Camara;
}
/** Where the things of one place are on the screen. */
interface Sitio {
  readonly pie: Punto;
  readonly estaca: Punto;
  readonly base: Punto;
  readonly centro: Punto;
  readonly etiqueta: Punto;
  readonly d: number;
}
const entre = (a: Punto, b: Punto, t: number): Punto => ({
    x: mezclar(a.x, b.x, t),
    y: mezclar(a.y, b.y, t),
  }),
  separados = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);

export class HuertoEnIsla extends Huerto {
  protected override readonly duraElGiro: number = 0.85;
  protected override readonly duraElArranque: number = 2.1;
  protected override readonly hayParedes: boolean = false;
  protected override sobres = sobresDe(['rábano', 'lechuga', 'zanahoria', 'papa', 'tomate']);

  /** The island, the bed on it, and how far one plant has to be from the next. */
  private radio = 168;
  private tierra = 145;
  private lejos = 54;
  private forma = redonda(168);
  private orilla: Punto[] = [];
  private cantero: Punto[] = [];
  private labrada: Labrada = { surcos: [], terrones: [] };
  private centro: Punto = { x: 180, y: 246 };
  /** How big what goes with each plant is. */
  private k = 0.9;
  private cerca = 2.2;
  private readonly capa = new Capa();
  private vista: Vista | null = null;

  /** Every place there has been, also the ones that were filled in. */
  private readonly sitios = new Map<number, Punto>();
  private hoyos: Hoyo[] = [];
  private elegidoEn: number | null = null;

  /** How much the camera has gone round, how fast it goes by itself, and where it was asked to go. */
  private rumbo = DESDE;
  private envion = 0;
  private rumboMeta: number | null = null;
  private readonly vaiven = muelle(0, 90, 9);
  private paneo: {
    readonly desde: Punto;
    base: number;
    x: number;
    t: number;
    gira: boolean;
  } | null = null;
  /** Where the next hole would be. */
  private mira: Punto | null = null;
  private miraFija = false;
  private seVeLaMira = 0;
  private cavados = 0;

  // ---- where things are

  protected override readonly sitioDe: DondeVa = (p) => this.sitios.get(p.hoyo) ?? { x: 0, y: 0 };
  private deFrente(): Camara {
    return new Camara(this.rumbo, 1, { x: 0, y: 0, z: CANTERO }, this.centro);
  }
  private pie(p: Punto): Punto {
    return this.deFrente().en(p.x, p.y, CANTERO);
  }
  private pieDe(lugar: number): Punto {
    const p = this.fotoVisible()[lugar];
    return this.pie(p ? this.sitioDe(p, lugar) : { x: 0, y: 0 });
  }
  protected override xDe(lugar: number): number {
    return this.pieDe(lugar).x;
  }
  protected override pisoDe(lugar: number): number {
    return this.pieDe(lugar).y;
  }

  protected override colocarMundo(): void {
    const { W, H } = this,
      radio = Math.min(W / 2 - 12, H * 0.385),
      k = limitar(radio / 187, 0.86, 1.3);
    // What was already dug stays in its place of the island, that is now bigger or smaller.
    const crece = (radio - PASTO) / this.tierra;
    for (const [n, p] of this.sitios) this.sitios.set(n, { x: p.x * crece, y: p.y * crece });
    this.hoyos = this.hoyos.map((h) => ({ ...h, ...this.sitios.get(h.n)! }));
    for (const c of this.caidas)
      if (c.suelo) c.suelo = { x: c.suelo.x * crece, y: c.suelo.y * crece };
    this.radio = radio;
    this.tierra = radio - PASTO;
    this.k = k;
    this.lejos = limitar(this.tierra * 0.41, 58, 104);
    this.celda = 60 * k;
    this.centro = { x: W / 2, y: Math.max(H * 0.385, radio * 0.44 + 108 * k + 26) };
    this.piso = this.centro.y;
    this.cerca = 2 / limitar(k, 0.9, 1.35);
    this.forma = redonda(radio);
    this.orilla = contorno(this.forma);
    this.cantero = contorno(redonda(this.tierra), 0.35);
    this.labrada = labrar(this.tierra);
    this.capa.olvidar();
    if (this.mira) this.mira = this.sugerido();
    this.acomodarSobres();
  }
  protected override colocarArco(): void {
    Object.assign(this.arco, orbitaPara(this.W, this.H));
  }
  protected override acomodarSobres(): void {
    const libres = this.sobres.filter((s) => !s.dado),
      paso = Math.min(84, (this.W - 14) / this.sobres.length);
    this.tamanoDelSobre = Math.min(1, paso / 80);
    libres.forEach((s, i) => {
      s.casa = { x: this.W / 2 + (i - (libres.length - 1) / 2) * paso, y: this.H - 120 };
      if (!s.x.x) s.x.x = s.casa.x;
      if (s !== this.enMano) {
        s.x.meta = s.casa.x;
        s.y.meta = s.casa.y;
      }
    });
  }

  private mirarDesde(g: number): Vista {
    const tablas = LADEO + Math.PI * g + this.vaiven.x,
      frente = this.deFrente();
    if (g === 0) return { g, abre: 0, cam: frente, suelo: frente, tablas, suyo: { x: 0, y: 0 } };
    const suyo = this.sitios.get(this.elegidoEn ?? -1) ?? { x: 0, y: 0 },
      abre = suave(tramo(g, 0.08, 1)),
      queda = 1 - 0.72 * abre,
      desde = (o: Punto): Camara =>
        new Camara(
          this.rumbo + Math.PI * g,
          mezclar(1, this.cerca, g),
          { x: o.x, y: o.y, z: CANTERO },
          entre(frente.en(suyo.x, suyo.y, CANTERO), { x: this.W / 2, y: this.pisoD + 12 }, g),
        );
    return {
      g,
      abre,
      tablas,
      suyo,
      cam: desde(suyo),
      suelo: desde({ x: suyo.x * queda, y: suyo.y * queda }),
    };
  }
  private sitio({ cam, abre }: Vista, x: number, y: number): Sitio {
    const pie = cam.en(x, y, CANTERO),
      q = this.k * cam.zoom,
      anclas = this.anclasDelDorso(),
      ancla = (nudo: NudoDelHuerto): Punto => anclas.find((a) => a.nudo === nudo)!,
      sobre = ancla('sobre'),
      etiqueta = ancla('etiqueta'),
      estaca = ancla('estaca'),
      cx = this.W / 2,
      cy = this.pisoD + 12,
      // In front, from its foot; from behind, where the rope of the other side looks for it.
      en = (fx: number, fy: number, bx: number, by: number): Punto => ({
        x: pie.x + mezclar(fx * q, bx, abre),
        y: pie.y + mezclar(fy * q, by, abre),
      });
    return {
      pie,
      estaca: en(-25, 9, estaca.x - cx, estaca.y - cy + 24),
      base: en(6, 47, sobre.x - cx, -8),
      centro: en(6, 31, sobre.x - cx, sobre.y - cy),
      etiqueta: en(27, 57, etiqueta.x - cx - 23, etiqueta.y - cy),
      d: cam.hondo(x, y),
    };
  }

  // ---- the holes

  private get vacios(): Hoyo[] {
    const fotos = [this.fotoDelDia(), ...(this.noche?.fotos ?? [])],
      hay = new Set(fotos.flatMap((f) => f.map((p) => p.hoyo)));
    return this.hoyos.filter((h) => !h.cierra && !hay.has(h.n));
  }
  /** The nearest place where there is room for one more. */
  private lugarPara(m: Punto, tope = 78): Punto | null {
    const r = Math.hypot(m.x, m.y),
      borde = this.tierra - 17 * this.k,
      c = r > borde ? { x: (m.x * borde) / r, y: (m.y * borde) / r } : m,
      cabe = (p: Punto): boolean =>
        Math.hypot(p.x, p.y) <= borde + 0.01 &&
        this.hoyos.every((h) => h.cierra || separados(h, p) >= this.lejos);
    if (cabe(c)) return c;
    for (let d = 5; d <= tope; d += 5)
      for (let i = 0; i < 16; i++) {
        const a = -this.rumbo + (i / 16) * Math.PI * 2,
          p = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d };
        if (cabe(p)) return p;
      }
    return null;
  }
  /** From what is seen, in halves of the bed, to the ground that is there now. */
  private enLaTierraDe(u: number, v: number): Punto {
    const c = Math.cos(this.rumbo),
      s = Math.sin(this.rumbo),
      r = this.tierra - 17 * this.k;
    return { x: (u * c + v * s) * r, y: (v * c - u * s) * r };
  }
  private sugerido(): Punto | null {
    for (const [u, v] of SUGERIDOS) {
      const p = this.enLaTierraDe(u, v);
      if (this.lugarPara(p, 0)) return p;
    }
    return this.lugarPara({ x: 0, y: 0 }, 260);
  }
  private abrir(p: Punto, n = this.sitios.size): Hoyo {
    const h: Hoyo = {
      n,
      x: p.x,
      y: p.y,
      abre: muelle(0, 330, 15),
      bulto: muelle(0, 260, 11),
      cierra: false,
    };
    h.abre.meta = 1;
    this.sitios.set(n, { x: p.x, y: p.y });
    this.hoyos.push(h);
    return h;
  }
  /** One more hole, where the hand said. The ones that nobody uses fill in by themselves, from the oldest one. */
  private cavar(m: Punto | null, tope?: number, salvo: readonly Hoyo[] = []): Hoyo | null {
    const p = m && this.lugarPara(m, tope);
    if (!p) return null;
    const de = new Set(this.original.map((s) => s.hoyo)),
      sobran = this.vacios.filter((h) => !de.has(h.n) && !salvo.includes(h));
    if (sobran.length >= VACIOS) {
      sobran[0]!.cierra = true;
      sobran[0]!.abre.meta = 0;
    }
    const h = this.abrir(p),
      q = this.pie(p);
    this.mota(q.x, q.y, 13, 215);
    if (!this.calma) this.golpe.v = 26;
    this.vibrar(12);
    this.fotoDelDia().forEach((x, i) => {
      const e = this.empujeDesde(p, this.sitioDe(x, i));
      if (Math.abs(e) > 0.3 && !this.calma) this.fisica(x.cuerpo).balanceo.v += 3 * e;
    });
    // With the keyboard the ring goes to the hole, that may be a bit away: the next Enter sows in it.
    this.mira = this.miraFija ? p : null;
    this.cavados++;
    this.anotar('cava', { van: this.cavados });
    this.avisarLugares();
    this.despertar();
    return h;
  }
  private noCabe(p: Punto): void {
    this.mota(p.x, p.y, 4, 90);
    this.anotar('no cabe');
  }

  /** The ground was touched: there is a hole there, or what goes in the one that there was. */
  private tocarLaTierra(p: Punto): void {
    const m = this.deFrente().suelo(p, CANTERO);
    if (Math.hypot(m.x, m.y) > this.tierra + 8) return;
    if (!this.esDeDia) {
      this.brinco.v = 70;
      this.anotar('cava a oscuras');
      return;
    }
    const h = this.vacioEn(p);
    if (h) this.resembrar(h.n);
    else if (!this.cavar(m, 40)) this.noCabe(p);
  }
  private vacioEn(p: Punto): Hoyo | null {
    const cerca = (h: Hoyo): number => {
      const q = this.pie(h);
      return Math.hypot(p.x - q.x, (p.y - q.y) * 1.3);
    };
    return (
      this.vacios
        .filter((h) => cerca(h) < 25 * this.k + 4)
        .sort((a, b) => cerca(a) - cerca(b))[0] ?? null
    );
  }

  // ---- sowing

  protected override alEmpezar(): void {
    this.mira = this.sugerido();
  }
  override darSobre(i: number): void {
    const s = this.sobres.filter((q) => !q.dado)[i],
      h = s && (this.vacios[0] ?? this.cavar(this.sugerido()));
    if (s && h) this.dar(s, h);
  }
  private dar(s: Sobre, h: Hoyo): void {
    if (s.dado) return;
    s.dado = true;
    const desde = { x: s.x.x, y: s.y.x },
      en: Hoyo[] = [h];
    // The two lettuces go one next to the other: another hole that was waiting there, or a new one.
    while (en.length < NUMEROS[s.tipo]!.length) {
      const otro =
        this.vacios
          .filter((q) => !en.includes(q) && separados(q, h) < this.lejos * 1.9)
          .sort((a, b) => separados(a, h) - separados(b, h))[0] ??
        this.cavar(this.alLado(h), 260, en) ??
        // Without room for one more, any of the ones that are waiting.
        this.vacios.find((q) => !en.includes(q));
      if (!otro) break;
      en.push(otro);
    }
    s.vuelo = { u: 0, de: desde, a: this.sitio(this.mirarDesde(0), h.x, h.y).centro };
    en.forEach((q, i) => {
      const id = NUMEROS[s.tipo]![i]!;
      this.granos.push({ u: -0.14 * i, de: { x: desde.x, y: desde.y - 26 }, a: this.pie(q) });
      this.orden.push(s.tipo);
      this.suceder(
        { que: 'entra', dato: { id, tipo: s.tipo, agua: 0, hoyo: q.n }, donde: 'atras' },
        0,
        0.95,
      );
    });
    this.acomodarSobres();
    // The keyboard goes on from the next place.
    this.mira = this.miraFija ? (this.vacios[0] ?? this.sugerido()) : null;
    if (this.sobres.every((q) => q.dado)) this.terminarDeSembrar();
    else this.avisarLugares();
  }
  /** To its right, as it is seen now. */
  private alLado(p: Punto): Punto {
    const d = this.deFrente().paso(this.lejos + 1, 0);
    return { x: p.x + d.x, y: p.y + d.y };
  }

  /** Something goes in that hole: the next packet, while there are, and then a seed of what is missing. */
  override resembrar(n?: number): void {
    if (!this.esDeDia) return;
    const h = this.vacios.find((q) => q.n === n) ?? this.vacios[0];
    if (!h) return;
    if (this.sembrando()) {
      const s = this.sobres.find((q) => !q.dado);
      if (s) this.dar(s, h);
      return;
    }
    const q = this.pie(h);
    if (this.fotoDelDia().length >= MAXIMO) {
      this.noCabe(q);
      return;
    }
    this.cerrarLaNoche();
    const { id, tipo } = this.queFalta(EXTRAS);
    this.granos.push({ u: 0, de: { x: q.x, y: q.y - 150 }, a: q });
    this.anotar('resiembra', { tipo });
    this.suceder({ que: 'entra', dato: { id, tipo, agua: 0, hoyo: h.n }, donde: 'atras' }, 0, 0.95);
  }

  /** The ones from the start, each one in its place, and what was sown later where nobody was. */
  protected override deNuevo(): readonly Semilla[] {
    const primeras = super.deNuevo(),
      suyos = new Set(primeras.map((p) => p.hoyo)),
      otras = this.lista.filter((p) => !suyos.has(p.hoyo) && !primeras.some((q) => q.id === p.id)),
      todas = [...primeras, ...otras.map((p) => ({ ...p, agua: 0 }))].slice(0, MAXIMO);
    for (const { hoyo } of todas) {
      const h = this.hoyos.find((q) => q.n === hoyo);
      if (!h) this.abrir(this.sitios.get(hoyo!)!, hoyo);
      else if (h.cierra) {
        h.cierra = false;
        h.abre.meta = 1;
      }
    }
    return todas;
  }

  /** What sprouts at night does it in the hole that the night left. */
  protected override sucesosDeLaNoche(): { sucesos: readonly Suceso<Semilla>[]; crece: boolean } {
    const noche = super.sucesosDeLaNoche(),
      sale = noche.sucesos.find((s) => s.que === 'sale'),
      suyo = sale && this.lista.find((p) => p.id === sale.id)?.hoyo;
    return {
      ...noche,
      sucesos: noche.sucesos.map((s) => {
        if (s.que !== 'entra') return s;
        const hoyo = suyo ?? (this.vacios[0] ?? this.abrir(this.sugerido() ?? { x: 0, y: 0 })).n;
        return { ...s, dato: { ...s.dato, hoyo } };
      }),
    };
  }

  // ---- the hand

  /** A bit smaller than in the row: here they are also one behind the other. */
  protected override escalaDe(tamano: number): number {
    return ESCALA_POR_TAMANO(tamano) * this.k * 0.92;
  }
  private altoDe(p: Foto[number]): number {
    return (ALTO[p.tipo] ?? 60) * this.escalaDe(p.tamano);
  }
  /** The nearest one to us that is under the finger: first by the plant, and then by its sign. */
  protected override lugarEn(p: Punto): number | null {
    const { k } = this,
      cam = this.deFrente(),
      todas = this.fotoVisible()
        .map((q, i) => {
          const s = this.sitioDe(q, i);
          return {
            i,
            pie: cam.en(s.x, s.y, CANTERO),
            alto: this.altoDe(q),
            d: cam.hondo(s.x, s.y),
          };
        })
        .sort((a, b) => b.d - a.d),
      tallo = todas.find(
        (q) =>
          Math.abs(p.x - q.pie.x) < 24 * k && p.y > q.pie.y - q.alto - 8 && p.y < q.pie.y + 10 * k,
      ),
      cartel = todas.find(
        (q) =>
          Math.abs(p.x - q.pie.x - 6 * k) < 26 * k &&
          p.y >= q.pie.y + 6 * k &&
          p.y < q.pie.y + 53 * k,
      );
    return (tallo ?? cartel)?.i ?? null;
  }
  protected override puedeTocar(p: Punto): boolean {
    return this.sembrando() ? this.sobreEn(p) !== null : this.lugarEn(p) !== null;
  }
  protected override cursor(p: Punto): string {
    if (this.dorso() || this.enLaLuna(p) || this.puedeTocar(p)) return super.cursor(p);
    return this.mira || this.vacioEn(p) ? 'pointer' : 'move';
  }
  protected override pasarPorEncima(p: Punto): void {
    if (this.miraFija || this.enMano || this.dorso()) return;
    const m = this.deFrente().suelo(p, CANTERO),
      libre =
        this.esDeDia &&
        Math.hypot(m.x, m.y) < this.tierra &&
        !this.enLaLuna(p) &&
        !this.puedeTocar(p) &&
        !this.vacioEn(p),
      nueva = libre ? this.lugarPara(m, 40) : null;
    if (!nueva && !this.mira) return;
    // Before the first one is sown, the one that is suggested stays.
    if (!nueva && !this.lista.length) this.mira = this.sugerido();
    else this.mira = nueva;
    this.despertar();
  }

  protected override tocarFrente(p: Punto): boolean {
    if (this.sembrando() && this.sobreEn(p)) return super.tocarFrente(p);
    const lugar = this.lugarEn(p),
      q = lugar === null ? undefined : this.fotoVisible()[lugar];
    this.antes = p;
    this.envion = 0;
    this.rumboMeta = null;
    if (q && lugar !== null) {
      if (this.sembrando()) this.fisica(q.cuerpo).ty.v = -300;
      else {
        this.elegir(lugar);
        if (this.esDeDia) {
          this.agarrar(lugar, q, p);
          return true;
        }
        this.mecer(lugar, q, p);
      }
    }
    // What does not come off turns: the whole island goes with the finger.
    this.paneo = { desde: p, base: this.rumbo, x: p.x, t: performance.now(), gira: !!q };
    return true;
  }
  protected override arrastrarFrente(p: Punto): void {
    super.arrastrarFrente(p);
    const g = this.paneo;
    if (!g) return;
    if (!g.gira && separados(p, g.desde) < TOQUE) return;
    if (!g.gira) {
      g.gira = true;
      g.base = this.rumbo + (p.x - g.desde.x) / this.radio;
      this.mira = null;
    }
    const t = performance.now(),
      dt = Math.max(1, t - g.t) / 1000,
      v = -(p.x - g.x) / this.radio / dt;
    this.envion = mezclar(this.envion, limitar(v, -7, 7), Math.min(1, dt * 22));
    g.x = p.x;
    g.t = t;
    this.rumbo = g.base - (p.x - g.desde.x) / this.radio;
  }
  protected override soltarFrente(cancelado = false): void {
    const s = this.enMano,
      g = this.paneo;
    this.paneo = null;
    if (cancelado) this.mira = this.lista.length ? null : this.sugerido();
    if (s && !cancelado) this.soltarSobre(s);
    else if (g?.gira) {
      if (this.calma || performance.now() - g.t > 70) this.envion = 0;
      if (Math.abs(this.dedo.x - g.desde.x) > TOQUE)
        this.anotar('gira la cámara', {
          grados: Math.round(((this.rumbo - g.base) * 180) / Math.PI),
        });
      this.avisarLugares();
    } else if (g) {
      this.envion = 0;
      if (!cancelado) this.tocarLaTierra(g.desde);
    } else super.soltarFrente(cancelado);
  }
  /** Under the packet, where the hand does not cover it. */
  private bajoElSobre(s: Sobre): Punto | null {
    const p = { x: s.x.meta, y: s.y.meta + 40 * this.tamanoDelSobre },
      m = this.deFrente().suelo(p, CANTERO);
    return Math.hypot(m.x, m.y) < this.tierra + 26 ? (this.vacioEn(p) ?? this.lugarPara(m)) : null;
  }
  private soltarSobre(s: Sobre): void {
    this.enMano = null;
    this.mira = null;
    if (Math.hypot(s.x.meta - s.casa.x, s.y.meta - s.casa.y) < 12) {
      this.darSobre(this.sobres.filter((q) => !q.dado).indexOf(s));
      return;
    }
    const m = this.bajoElSobre(s),
      h = m && (this.vacios.find((q) => q.x === m.x && q.y === m.y) ?? this.cavar(m));
    if (h) this.dar(s, h);
    else this.acomodarSobres();
  }

  /** For the buttons, and for the keyboard. */
  girar(d: number): void {
    if (this.dorso()) return;
    const meta = (this.rumboMeta ?? this.rumbo) + d * CUARTO;
    this.envion = 0;
    if (this.calma) this.rumbo = meta;
    this.rumboMeta = meta;
    this.anotar('gira la cámara', { grados: Math.round((d * CUARTO * 180) / Math.PI) });
    this.despertar();
  }
  /** The keyboard chooses the place with the arrows. */
  apuntarLaTierra(si: boolean): void {
    this.miraFija = si;
    this.mira = si ? (this.vacios[0] ?? this.sugerido()) : null;
    this.despertar();
  }
  moverLaMira(dx: number, dy: number): void {
    const m = this.mira ?? { x: 0, y: 0 },
      d = this.deFrente().paso(dx * 15 * this.k, dy * 9 * this.k),
      p = { x: m.x + d.x, y: m.y + d.y },
      r = Math.hypot(p.x, p.y),
      tope = this.tierra - 17 * this.k;
    this.mira = r > tope ? { x: (p.x * tope) / r, y: (p.y * tope) / r } : p;
    this.despertar();
  }
  usarLaMira(): void {
    if (this.mira) this.tocarLaTierra(this.pie(this.mira));
    this.despertar();
  }

  override darVuelta(si = !this.dorso(), lugar = this.elegido ?? 0): void {
    const foto = this.fotoVisible();
    if (si && !this.dorso() && foto.length) {
      this.elegidoEn = foto[limitar(lugar, 0, foto.length - 1)]!.hoyo;
      this.envion = 0;
      this.rumboMeta = null;
      this.mira = null;
    }
    super.darVuelta(si, lugar);
  }
  protected override avisarLugares(): void {
    // Who is looked at from near is who is in that place, although they have all been born again.
    if (this.dorso()) {
      const i = this.fotoVisible().findIndex((p) => p.hoyo === this.elegidoEn);
      if (i >= 0) this.elegido = i;
    }
    super.avisarLugares();
  }

  private hoyoDe(lugar: number): Hoyo | undefined {
    const n = this.fotoVisible()[lugar]?.hoyo;
    return this.hoyos.find((h) => h.n === n);
  }
  protected override bultoDe(lugar: number): Muelle {
    return this.hoyoDe(lugar)?.bulto ?? super.bultoDe(0);
  }
  private empujeDesde(a: Punto, b: Punto): number {
    const d = this.pie(b).x - this.pie(a).x;
    return (d < 0 ? -1 : 1) * Math.min(1, (this.lejos * 1.15) / Math.max(1, separados(a, b)));
  }
  protected override empuje(foto: Foto, i: number, lugar: number): number {
    return this.empujeDesde(this.sitioDe(foto[lugar]!, lugar), this.sitioDe(foto[i]!, i));
  }

  // ---- what falls, falls on the border of the island, or off it

  protected override dondeCae(x: number, hondo: number): number {
    const mx = x - this.centro.x,
      a = this.radio - 9;
    if (Math.abs(mx) >= a) return 1e6;
    return this.centro.y + CANTERO + (Math.sqrt(a * a - mx * mx) - hondo * 15) * K;
  }
  /** Near the border of the screen it lies down inwards, or it would be cut. */
  protected override dejarCaer(f: Fuera): void {
    super.dejarCaer(f);
    const c = this.caidas.at(-1)!,
      lado = c.x - this.W / 2;
    if (Math.abs(lado) > this.W / 2 - 70) {
      c.acuesta = -Math.sign(lado) * Math.abs(c.acuesta);
      c.vg = -Math.sign(lado) * Math.abs(c.vg);
    }
  }
  protected override mota(x: number, y: number, cuantas: number, fuerza: number): void {
    this.dondeLasMotas = y;
    super.mota(x, y, cuantas, fuerza);
  }
  private dondeLasMotas = 0;

  protected override moverMundo(dt: number): boolean {
    for (const c of this.caidas) {
      if (!c.quieta) {
        c.piso = this.dondeCae(c.x, c.hondo);
        c.suelo = c.piso < 1e5 ? this.deFrente().suelo({ x: c.x, y: c.piso }) : undefined;
      }
      if (c.y > this.H + 160) c.alfa = 0;
    }
    let vivo = super.moverMundo(dt);
    for (const h of this.hoyos) for (const m of [h.abre, h.bulto]) if (avanzar(m, dt)) vivo = true;
    if (this.hoyos.some((h) => h.cierra && h.abre.x < 0.03))
      this.hoyos = this.hoyos.filter((h) => !h.cierra || h.abre.x >= 0.03);
    if (this.moverLaCamara(dt)) vivo = true;
    if (this.enMano) this.mira = this.bajoElSobre(this.enMano);
    const ver = this.mira && !this.dorso() ? 1 : 0;
    if (this.seVeLaMira !== ver) {
      this.seVeLaMira = ver
        ? Math.min(1, this.seVeLaMira + dt * 7)
        : Math.max(0, this.seVeLaMira - dt * 7);
      vivo = true;
    }
    return vivo;
  }
  private moverLaCamara(dt: number): boolean {
    const antes = this.rumbo;
    if (!this.paneo) {
      if (this.rumboMeta !== null) {
        this.rumbo += (this.rumboMeta - this.rumbo) * (1 - Math.exp(-dt * 8));
        if (Math.abs(this.rumboMeta - this.rumbo) < 0.004) {
          this.rumbo = this.rumboMeta;
          this.rumboMeta = null;
          this.avisarLugares();
        }
      } else if (this.envion) {
        this.rumbo += this.envion * dt;
        this.envion *= Math.exp(-dt * 3.2);
        if (Math.abs(this.envion) < 0.03) {
          this.envion = 0;
          this.avisarLugares();
        }
      }
    }
    // The signs lag behind a bit, as if they weighed.
    const v = this.paneo ? this.envion : (this.rumbo - antes) / Math.max(dt, 0.001);
    this.vaiven.meta = this.calma ? 0 : limitar(-v * 0.09, -0.42, 0.42);
    return avanzar(this.vaiven, dt) || this.rumbo !== antes || this.paneo !== null;
  }
  private get girando(): boolean {
    return (
      !!this.paneo?.gira ||
      this.rumboMeta !== null ||
      this.envion !== 0 ||
      (this.haciaElNudo > 0 && this.haciaElNudo < 1)
    );
  }

  // ---- the moon, round the island

  protected override lugarDeLaLuna(): Punto {
    return lugarEnLaOrbita(this.astro());
  }
  protected override pintarLuna(ctx: Ctx): void {
    if (this.hayLuna()) pintarLunaDelante(ctx, this.astro());
  }

  // ---- the drawing

  protected override pintarMundo(ctx: Ctx, cuadro: Cuadro): void {
    const g = suave(this.haciaElNudo),
      // With reduced motion the camera does not travel: it is on one side or on the other.
      v = (this.vista = this.mirarDesde(this.calma ? (g < 0.5 ? 0 : 1) : g));
    pintarCielo(ctx, this.W, this.H, this.n, v.cam.giro);
    if (this.hayLuna()) pintarLunaDetras(ctx, this.astro());
    ctx.save();
    ctx.translate(0, this.golpe.x);
    this.escena(ctx, cuadro, v);
    if (v.g === 1) this.pintarLoAtado(ctx, cuadro);
    if (v.g === 0) this.pintarMotas(ctx, this.dondeLasMotas);
    ctx.restore();
    if (this.n > 0.01) this.oscurecer(ctx, this.n * 0.86);
    if (v.g === 0) {
      if (cuadro.lluvia > 0) this.llover(ctx, cuadro.lluvia);
      if (this.brilla > 0 && this.elegido !== null) {
        const p = cuadro.cuerpos.find((q) => q.indice === this.elegido);
        if (p) this.sogaDeLaFila(ctx, p, cuadro, Math.min(1, this.brilla * 1.6));
      }
      this.pintarSobresDeLaMano(ctx);
      this.pintarLoQueTengo(ctx);
    }
    if (this.calma && g > 0 && g < 1) {
      ctx.fillStyle = 'rgba(201,197,188,' + (1 - Math.abs(2 * g - 1)) + ')';
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  private pintarLoQueTengo(ctx: Ctx): void {
    const f = this.fuera;
    if (!f) return;
    const e = this.escalaDe(f.tamano) * f.salto.x;
    ctx.save();
    ctx.translate(f.x.x, f.y.x - f.agarre);
    ctx.rotate(f.gira.x);
    ctx.translate(0, f.agarre);
    // It dangles, and it turns on itself.
    pintarEntera(
      ctx,
      f.tipo,
      f.sena,
      e,
      { ...SUELTA, balanceo: -f.gira.x * 0.5 },
      f.gira.x * 1.7 + f.x.x * 0.006,
    );
    ctx.restore();
  }

  private pintarLaIsla(ctx: Ctx, { suelo: cam }: Vista): void {
    const { W, H, fino, orilla } = this,
      hondo = (70 + this.radio * 0.2) * cam.zoom,
      clave = [cam.giro, cam.zoom, cam.o.x, cam.o.y, cam.c.x, cam.c.y, W, H, fino].join();
    this.capa.poner(
      ctx,
      {
        clave,
        cam,
        vista: cam,
        quieta: false,
        borde: orilla.map((p) => cam.en(p.x, p.y)),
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
          (x, y) => Math.hypot(x, y) > this.tierra + 5,
        );
        pintarCantero(c, this.cantero, cam, CANTERO, this.labrada);
      },
    );
  }
  private piedra(ctx: Ctx, p: Punto, r: number, i: number): void {
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(44,41,36,.24)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, r * 0.1, r * 1.25, r * 0.55, 0, 0, 7);
    ctx.fill();
    const forma = (q: number, x: number, y: number): void => {
      ctx.beginPath();
      for (let j = 0; j < 7; j++) {
        const a = (j / 7) * Math.PI * 2,
          l = r * q * (0.86 + 0.28 * azar(i * 11 + j));
        ctx.lineTo(x + Math.cos(a) * l, y - r * 0.45 + Math.sin(a) * l * 0.78);
      }
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillStyle = '#57534c';
    forma(1.12, 0, 0);
    ctx.fillStyle = '#8f8a80';
    forma(1, 0, 0);
    ctx.fillStyle = '#bdb8ad';
    forma(0.6, -r * 0.24, -r * 0.2);
  }

  /** Where the hole would go: a ring on the ground, as the shadow of what is about to happen. */
  private pintarLaMira(ctx: Ctx, v: Vista): void {
    const m = this.mira;
    if (!m || this.seVeLaMira < 0.02) return;
    const p = v.cam.en(m.x, m.y, CANTERO),
      s = this.enMano,
      r = 17 * this.k * mezclar(1.35, 1, suave(this.seVeLaMira)),
      aro = (x: number, y: number, alfa: number): void => {
        ctx.globalAlpha = alfa * this.seVeLaMira;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * K, 0, 0, 7);
        ctx.fillStyle = 'rgba(251,249,244,.34)';
        ctx.fill();
        ctx.strokeStyle = '#fbf9f4';
        ctx.lineWidth = 2.6;
        ctx.setLineDash(s ? [] : [5, 4]);
        ctx.stroke();
      };
    ctx.save();
    aro(p.x, p.y, 1);
    // The packet of the lettuces has two.
    if (s && NUMEROS[s.tipo]!.length > 1) {
      const q = v.cam.en(...(Object.values(this.alLado(m)) as [number, number]), CANTERO);
      aro(q.x, q.y, 0.55);
    }
    ctx.restore();
  }

  private luces(): { dx: number; dy: number; alfa: number }[] {
    const m = 2 * limitar(this.luna, 0, 1) - 1,
      hondo = Math.sqrt(1 - m * m);
    return [
      { dx: -0.36, dy: 0.3, alfa: 0.19 * (1 - this.n) },
      // The moon is on our side: the shadows go away from it.
      { dx: -m * 0.95, dy: -0.08 - 0.4 * hondo, alfa: 0.36 * this.n },
    ].filter((l) => l.alfa > 0.015);
  }

  private medida(p: PoseDeCuerpo, v: Vista): number {
    const lejos = this.escalaDe(p.tamano) * v.cam.zoom;
    if (!v.abre) return lejos * p.escala;
    const alta = p.tipo === 'tomate' || p.tipo === 'maíz' ? 0.82 : 1;
    return (
      mezclar(lejos, Math.max(1.25, 2 * ESCALA_POR_TAMANO(p.tamano)) * alta, v.abre) * p.escala
    );
  }
  private masCerca<T extends { lugar: number; fondo: number }>(
    poses: readonly T[],
    p: Punto,
  ): T | undefined {
    const d = (q: T): number => Math.hypot(q.lugar - p.x, q.fondo - p.y);
    return [...poses].sort((a, b) => d(a) - d(b))[0];
  }

  private escena(ctx: Ctx, cuadro: Cuadro, v: Vista): void {
    const { cam, abre, g, suyo, tablas } = v,
      { k } = this,
      cosas: Cosa[] = [],
      esSuyo = (p: { lugar: number; fondo: number }): boolean =>
        g > 0 && Math.hypot(p.lugar - suyo.x, p.fondo - suyo.y) < 16,
      // The others leave when one of them is looked at from near.
      ver = (p: { lugar: number; fondo: number }): number =>
        g === 0 || esSuyo(p) ? 1 : 1 - Math.min(1, abre * 1.5),
      ancho = 52,
      kLetrero = mezclar(cam.zoom * 0.95 * k, 1.66, abre),
      kEtiqueta = mezclar(cam.zoom * k, 2.5, abre),
      kEstaca = mezclar(cam.zoom * k, 2.4, abre),
      kMonte = mezclar(cam.zoom * k, 2.3, abre),
      cuerpos = cuadro.cuerpos
        .map((p) => ({ p, s: this.sitio(v, p.lugar, p.fondo), e: this.medida(p, v), ver: ver(p) }))
        .filter((q) => q.ver > 0.02),
      datos = cuadro.datos
        .map((p) => ({ p, s: this.sitio(v, p.lugar, p.fondo), ver: ver(p) }))
        .filter((q) => q.ver > 0.02),
      estacas = cuadro.estacas
        .map((p) => ({ p, s: this.sitio(v, p.lugar, p.fondo), ver: ver(p) }))
        .filter((q) => q.ver > 0.02),
      poner = (d: number, alfa: number, pinta: () => void): void =>
        void cosas.push({
          d,
          pinta: () => {
            ctx.globalAlpha = Math.max(0, Math.min(1, alfa));
            pinta();
          },
        }),
      // How far to the front of its plant its stake and its sign are. The sign less than it looks: a plant that is next to
      // it, nearer to us, is seen whole.
      dEstaca = (9 * k) / K + 0.1,
      dLetrero = mezclar((25 * k) / K, -0.8, abre);

    this.pintarLaIsla(ctx, v);

    ctx.save();
    ctx.clip(camino(this.orilla.map((p) => v.suelo.en(p.x, p.y))));
    for (const l of this.luces())
      this.sombras(ctx, l, v, cuerpos, datos, estacas, { ancho, kLetrero, kEstaca });
    for (const c of this.caidas) {
      if (!c.suelo) continue;
      const q = cam.en(c.suelo.x, c.suelo.y);
      this.sombraRedonda(
        ctx,
        { x: q.x + Math.sin(c.gira) * 26 * c.escala * c.chica * cam.zoom, y: q.y },
        c.quieta ? 0 : (c.piso - c.y) * cam.zoom,
        30 * c.escala * cam.zoom * c.chica,
        c.alfa * (1 - abre),
      );
    }
    const f = this.fuera;
    if (f && g === 0) {
      const piso = this.centro.y + CANTERO;
      this.sombraRedonda(
        ctx,
        { x: f.x.x, y: Math.max(piso, f.y.x) },
        Math.max(0, piso - f.y.x),
        26 * this.escalaDe(f.tamano),
        1,
      );
    }
    ctx.restore();
    if (g === 0) this.pintarLaMira(ctx, v);

    PIEDRAS.forEach(([a, r], i) => {
      const x = Math.cos(a) * (this.radio - 11),
        y = Math.sin(a) * (this.radio - 11);
      poner(cam.hondo(x, y) - 60 * k, 1 - abre, () =>
        this.piedra(ctx, cam.en(x, y), r * k * cam.zoom, i),
      );
    });
    for (const h of this.hoyos) {
      const suelto = { lugar: h.x, fondo: h.y },
        lleno = Math.min(
          1,
          cuadro.cuerpos.reduce(
            (n, p) => n + (Math.hypot(p.lugar - h.x, p.fondo - h.y) < 13 ? p.escala : 0),
            0,
          ),
        ),
        pie = cam.en(h.x, h.y, CANTERO);
      // A hole is flat: whatever stands behind it covers it, and not the other way round.
      if (h.abre.x > 0.02)
        poner(cam.hondo(h.x, h.y) - 0.6 - (1 - lleno) * 90 * k, ver(suelto), () =>
          this.monte(ctx, pie, kMonte * h.abre.x, lleno, h.bulto.x, h.n),
        );
    }
    for (const { p, s, ver: a } of estacas)
      if (g < 1 || !esSuyo(p))
        poner(s.d + dEstaca, a, () => {
          const sube = (1 - Math.min(1, p.alfa)) * 30 * kEstaca;
          if (sube > 0.5) {
            // It comes out of the ground, or it goes in.
            ctx.beginPath();
            ctx.rect(s.estaca.x - 60, s.estaca.y - 200, 120, 200 + 3 * kEstaca);
            ctx.clip();
          }
          this.poste(
            ctx,
            { x: s.estaca.x, y: s.estaca.y - p.alza * cam.zoom + sube },
            tablas,
            p.numero,
            kEstaca,
          );
        });
    for (const { p, s, e, ver: a } of cuerpos) {
      poner(s.d, a, () => this.enLaTierra(ctx, p, s.pie, e, v));
      // The rope goes with its plant: what is nearer covers it.
      if (g === 0)
        poner(
          s.d +
            (this.nudo() === 'sobre' || this.nudo() === 'etiqueta'
              ? dLetrero
              : this.nudo() === 'estaca'
                ? dEstaca
                : 0) +
            0.2,
          a,
          () => this.sogaDeLaFila(ctx, p, cuadro, 0),
        );
      else if (g < 1 || !esSuyo(p))
        poner(s.d + 1.4, a, () =>
          this.cuerdaDeVuelta(ctx, p, s, cuadro, v, kLetrero, kEstaca, kEtiqueta),
        );
    }
    for (const { p, s, ver: a } of datos)
      poner(s.d + dLetrero, a * p.alfa, () => {
        ctx.translate(0, -p.alza * cam.zoom);
        this.letrero(ctx, s, p, tablas, ancho, kLetrero, kEtiqueta, g === 1 && esSuyo(p), abre);
      });
    const s = this.noche && cuadro.saliente;
    if (s && g === 0) {
      const { pie, d } = this.sitio(v, s.lugar, s.fondo);
      poner(d + 1, 1 - s.f ** 2, () => {
        ctx.translate(pie.x + Math.sin(s.f * 5) * 9, pie.y - 58 - suave(s.f) * 170);
        ctx.rotate(Math.sin(s.f * 7) * 0.22);
        pintarEntera(
          ctx,
          s.puesto.tipo,
          s.puesto.sena,
          this.escalaDe(s.puesto.tamano),
          SUELTA,
          s.f * 5,
        );
      });
    }
    for (const c of this.caidas) {
      const q = c.suelo ? cam.en(c.suelo.x, c.suelo.y) : c,
        alto = c.suelo && !c.quieta ? (c.piso - c.y) * cam.zoom : 0;
      poner(c.suelo ? cam.hondo(c.suelo.x, c.suelo.y) : 1e4, c.alfa * (1 - abre), () => {
        ctx.translate(q.x, q.y - alto - 5 * c.chica * cam.zoom);
        ctx.rotate(c.gira);
        ctx.scale(c.chica * cam.zoom, c.chica * cam.zoom);
        this.tirada(ctx, c.tipo, c.sena, c.escala);
      });
    }
    cosas.sort((a, b) => a.d - b.d);
    for (const c of cosas) {
      ctx.save();
      c.pinta();
      ctx.restore();
    }
  }

  // ---- shadows

  private sombraRedonda(ctx: Ctx, p: Punto, alto: number, r: number, alfa: number): void {
    const lejos = tramo(alto, 0, 210);
    ctx.fillStyle = 'rgba(44,41,36,' + mezclar(0.36, 0.1, lejos) * alfa + ')';
    ctx.beginPath();
    ctx.ellipse(
      p.x - alto * 0.08,
      p.y + alto * 0.05,
      r * mezclar(1, 1.5, lejos),
      r * K * mezclar(0.8, 1.2, lejos),
      0,
      0,
      7,
    );
    ctx.fill();
  }
  private sombras(
    ctx: Ctx,
    { dx, dy, alfa }: { dx: number; dy: number; alfa: number },
    v: Vista,
    cuerpos: readonly { p: PoseDeCuerpo; s: Sitio; e: number; ver: number }[],
    datos: readonly { p: PoseDeDato; s: Sitio; ver: number }[],
    estacas: readonly { p: PoseDeEstaca; s: Sitio; ver: number }[],
    { ancho, kLetrero, kEstaca }: { ancho: number; kLetrero: number; kEstaca: number },
  ): void {
    const t = tabla(v.tablas);
    ctx.fillStyle = 'rgba(38,35,31,' + alfa + ')';
    ctx.beginPath();
    for (const { p, s, ver } of datos) {
      const m = (ancho / 2) * kLetrero * Math.min(1, p.alfa * ver),
        h = s.base.y - s.centro.y + p.alza,
        en = (u: number, z: number): [number, number] => [
          s.base.x + u * t.a + z * dx,
          s.base.y + u * t.b + z * dy,
        ];
      ctx.moveTo(...en(-m, h - 21 * kLetrero));
      ctx.lineTo(...en(m, h - 21 * kLetrero));
      ctx.lineTo(...en(m, h + 21 * kLetrero));
      ctx.lineTo(...en(-m, h + 21 * kLetrero));
      ctx.closePath();
    }
    for (const { p, s, ver } of estacas) {
      const w = 5 * kEstaca * ver,
        h = 34 * kEstaca * Math.min(1, p.alfa) * ver;
      ctx.moveTo(s.estaca.x - w, s.estaca.y - 1);
      ctx.lineTo(s.estaca.x + w, s.estaca.y + 2);
      ctx.lineTo(s.estaca.x + w + h * dx, s.estaca.y + 2 + h * dy);
      ctx.lineTo(s.estaca.x - w + h * dx, s.estaca.y - 1 + h * dy);
      ctx.closePath();
    }
    ctx.fill();
    for (const { p, s, e, ver } of cuerpos) {
      const f = this.fisicas.get(p.cuerpo),
        estira = 1 + limitar(-(f?.ty.x ?? 0) + p.estira * 40, -20, 160) / 110;
      ctx.save();
      ctx.globalAlpha = alfa * Math.min(1, p.escala) * ver;
      ctx.transform(1, 0, -dx, -dy, s.pie.x, s.pie.y + 1);
      ctx.scale(e, e * estira);
      this.estampas.poner(
        ctx,
        'sombra ' + p.tipo + p.sena,
        [-52, -118, 104, 150],
        this.fino,
        (c) => {
          pintarCopa(c, p.tipo, p.sena, 1, SUELTA, 0);
          c.globalCompositeOperation = 'source-in';
          c.fillStyle = '#26231f';
          c.fillRect(-60, -130, 120, 170);
        },
      );
      ctx.restore();
    }
  }

  // ---- each thing

  private enLaTierra(ctx: Ctx, p: PoseDeCuerpo, pie: Punto, e: number, v: Vista): void {
    // Without a size there is nothing to lean, and a division by its height.
    if (e < 0.004) return;
    const { abre, cam } = v,
      suelta = this.tension(p, e),
      t: Tension =
        abre && suelta !== SUELTA
          ? { ...suelta, tx: suelta.tx * (1 + 0.5 * abre), ty: suelta.ty * (1 + 0.5 * abre) }
          : suelta,
      // The ones that are all leaves are lifted a bit to show their stem: it is one of the places where the rope can go.
      tronco = p.tipo === 'lechuga' || p.tipo === 'papa' ? abre * p.escala : 0,
      alza = p.alza * cam.zoom + 27 * tronco,
      boca = (BOCA[p.tipo] ?? 7) * e;
    ctx.translate(pie.x, pie.y);
    if (tronco > 0.02) {
      ctx.save();
      ctx.scale(1, tronco);
      this.tronco(ctx, p.escala);
      ctx.restore();
    } else if (p.alza < 1) {
      ctx.beginPath();
      ctx.ellipse(0, 0, boca, boca * K * 0.8, 0, 0, 7);
      ctx.fillStyle = '#5a544a';
      ctx.fill();
    }
    if (ASOMA[p.tipo] || t.raiz > 0.5 || p.alza > 0.5 || t.ty < -8) {
      ctx.save();
      if (p.alza < 6) {
        // The near border of the hole covers what is still inside.
        ctx.beginPath();
        ctx.rect(-300, -900, 600, 900);
        ctx.ellipse(0, 0, boca, boca * K * 0.8, 0, 0, Math.PI);
        ctx.clip();
      }
      ctx.translate(0, -alza);
      // On its way to another place it is seen whole, with its root folded.
      pintarRaiz(ctx, p.tipo, e, t, p.alza >= 6);
      ctx.restore();
    }
    ctx.translate(0, -alza + (1 - Math.min(1, p.escala)) * 9);
    const rumbo = cam.giro;
    if (this.tirando?.cuerpo === p.cuerpo || p.estira > 0 || this.girando || p.alza > 0) {
      pintarCopa(ctx, p.tipo, p.sena, e, t, rumbo);
      return;
    }
    // While the camera is still, each one is a picture that leans and stretches.
    const entera = { ...p, tamano: Math.ceil(p.tamano), escala: 1 },
      grande = this.medida(entera, v),
      s = e / grande,
      alto = (ALTO[p.tipo] ?? 60) * e;
    if (t === SUELTA) ctx.scale(s, s);
    else
      ctx.transform(
        s * (1 + t.aplaste * 0.6),
        0,
        -s * (t.tx / alto + Math.sin(t.balanceo * (0.35 + alto / 160))),
        s * (1 - t.aplaste - t.ty / alto),
        0,
        0,
      );
    this.estampas.poner(
      ctx,
      'copa ' + p.tipo + p.sena + ' ' + grande.toFixed(3) + ' ' + rumbo.toFixed(2),
      [-54 * grande, -116 * grande, 108 * grande, 148 * grande],
      this.fino,
      (c) => pintarCopa(c, p.tipo, p.sena, grande, SUELTA, rumbo),
    );
  }
  private tirada(ctx: Ctx, tipo: string, sena: number, e: number): void {
    this.estampas.poner(
      ctx,
      'tirada ' + tipo + sena + ' ' + e.toFixed(3),
      [-54 * e, -116 * e, 108 * e, 180 * e],
      this.fino,
      (c) => pintarEntera(c, tipo, sena, e, SUELTA, 0.4, true),
    );
  }

  /** The little hill round the foot, or the hole that was left. */
  private monte(ctx: Ctx, pie: Punto, k: number, lleno: number, b: number, i: number): void {
    ctx.translate(pie.x, pie.y);
    if (lleno < 0.98) {
      ctx.globalAlpha *= 1 - lleno;
      ctx.beginPath();
      ctx.ellipse(0, 1 * k, 17 * k, 17 * K * k * 0.86, 0, 0, 7);
      ctx.fillStyle = '#c0b9ab';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 1 * k, 14.5 * k, 14.5 * K * k * 0.86, 0, 0, 7);
      ctx.fillStyle = '#756d61';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 3 * k, 12.6 * k, 5 * k, 0, 0, 7);
      ctx.fillStyle = '#35312c';
      ctx.fill();
      ctx.globalAlpha /= 1 - lleno || 1;
    }
    if (lleno > 0.02) {
      const alto = (8 + 8 * Math.max(-0.4, b)) * (0.35 + 0.65 * lleno) * k,
        ancho = (22 + 3 * b) * k * (0.6 + 0.4 * lleno),
        y = 5 * k;
      ctx.beginPath();
      ctx.moveTo(-ancho, y);
      ctx.quadraticCurveTo(-ancho * 0.62, y - alto * 1.45, 0, y - alto * 1.2);
      ctx.quadraticCurveTo(ancho * 0.62, y - alto * 1.45, ancho, y);
      ctx.ellipse(0, y, ancho, ancho * K * 0.72, 0, 0, Math.PI);
      ctx.fillStyle = '#8f887c';
      ctx.fill();
      ctx.strokeStyle = '#5f594f';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-ancho * 0.24, y - alto * 0.3, ancho * 0.62, alto * 0.62, -0.1, 0, 7);
      ctx.fillStyle = '#aca596';
      ctx.fill();
    }
    if (b > 0.18) {
      ctx.strokeStyle = 'rgba(66,61,54,' + Math.min(0.9, b) + ')';
      ctx.lineWidth = 1.5 * Math.sqrt(k);
      ctx.beginPath();
      for (const a of [-2.7, -2.1, -0.95, -0.4, 0.3, 1.2, 2.1, 2.85]) {
        const l = (14 + 25 * b * (0.7 + azar(a * 9 + i) * 0.6)) * k,
          c = Math.cos(a),
          s = Math.sin(a) * K;
        ctx.moveTo(c * 10 * k, (3 + s * 10) * k);
        ctx.lineTo(c * l * 0.6 + 2, 4 * k + s * l * 0.72);
        ctx.lineTo(c * l, 4 * k + s * l);
      }
      ctx.stroke();
    }
  }

  /** The stake: four sides and a top, with its number on two of them. */
  private poste(ctx: Ctx, p: Punto, giro: number, numero: number, k: number): void {
    const w = 6 * k,
      f = 4.2 * k,
      alto = 33 * k,
      cos = Math.cos(giro),
      sin = Math.sin(giro),
      en = (x: number, y: number, z = 0): [number, number] => [
        p.x + x * cos - y * sin,
        p.y + (x * sin + y * cos) * K - z,
      ];
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#4d4840';
    for (const [nx, ny, ax, ay, bx, by] of [
      [0, 1, -w, f, w, f],
      [0, -1, w, -f, -w, -f],
      [1, 0, w, f, w, -f],
      [-1, 0, -w, -f, -w, f],
    ] as const) {
      if (nx * sin + ny * cos <= 0.02) continue;
      const a = en(ax, ay),
        b = en(bx, by),
        ancho = Math.hypot(bx - ax, by - ay);
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.lineTo(b[0], b[1] - alto);
      ctx.lineTo(a[0], a[1] - alto);
      ctx.closePath();
      ctx.fillStyle = tono('#8a8378', -0.32 * (nx * cos - ny * sin));
      ctx.fill();
      ctx.stroke();
      if (!ny) continue;
      ctx.save();
      ctx.transform(
        (b[0] - a[0]) / ancho,
        (b[1] - a[1]) / ancho,
        0,
        1,
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 - alto + 8.5 * k,
      );
      ctx.fillStyle = '#fbf9f4';
      ctx.font = '700 ' + 11.5 * k + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(numero), 0, 0);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(...en(-w, -f, alto));
    ctx.lineTo(...en(w, -f, alto));
    ctx.lineTo(...en(w, f, alto));
    ctx.lineTo(...en(-w, f, alto));
    ctx.closePath();
    ctx.fillStyle = '#b3ac9f';
    ctx.fill();
    ctx.stroke();
  }

  /** The packet, with its thickness, turned as the row. */
  private sobreParado(
    ctx: Ctx,
    c: Punto,
    giro: number,
    tipo: string,
    ancho: number,
    k: number,
  ): void {
    const t = tabla(giro),
      m = (ancho / 2) * k;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.save();
    ctx.transform(t.a, t.b, 0, 1, t.gx * 5 * k, t.gy * 5 * k);
    ctx.beginPath();
    ctx.roundRect(-m, -21 * k, ancho * k, 42 * k, 3 * k);
    ctx.fillStyle = '#a7a194';
    ctx.fill();
    ctx.strokeStyle = '#5f5b54';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.transform(t.a * k, t.b * k, 0, k, 0, 0);
    this.sobre(ctx, tipo, null, ancho, false);
    ctx.restore();
  }
  private etiquetaColgada(ctx: Ctx, c: Punto, giro: number, id: number, k: number): void {
    const t = tabla(giro),
      s = this.lado(giro);
    ctx.save();
    ctx.transform(t.a * k, t.b * k, 0, k, c.x, c.y);
    ctx.beginPath();
    for (const [x, y] of [
      [13, -7.5],
      [-9, -7.5],
      [-14.5, 0],
      [-9, 7.5],
      [13, 7.5],
    ] as const)
      ctx.lineTo(x * s, y);
    ctx.closePath();
    ctx.fillStyle = '#e8e3d8';
    ctx.fill();
    ctx.strokeStyle = '#6f6b64';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-9 * s, 0, 1.8, 0, 7);
    ctx.stroke();
    ctx.fillStyle = '#2f3234';
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(id), 3.6 * s, 0.6);
    ctx.restore();
  }
  /** The hole of the tag is on the left, and from behind on the right. */
  private lado(giro: number): 1 | -1 {
    return Math.cos(giro) < 0 ? -1 : 1;
  }
  private letrero(
    ctx: Ctx,
    s: Sitio,
    d: PoseDeDato,
    giro: number,
    ancho: number,
    k: number,
    kE: number,
    soloElPalo: boolean,
    abre: number,
  ): void {
    const { centro: c, base, etiqueta: e } = s,
      t = tabla(giro),
      w = 2 * k;
    ctx.fillStyle = '#6f685d';
    ctx.fillRect(c.x + t.gx * 2 * k - w, c.y - 30 * k, w * 2, base.y - c.y + 30 * k);
    ctx.fillStyle = '#958d80';
    ctx.fillRect(c.x + t.gx * 2 * k - w, c.y - 30 * k, w * 0.8, base.y - c.y + 30 * k);
    if (!soloElPalo) this.sobreParado(ctx, c, giro, d.nombre, ancho, k);
    ctx.strokeStyle = '#6f6b64';
    ctx.lineWidth = mezclar(1, 1.6, abre);
    ctx.beginPath();
    const x = c.x - 9 * k * abre;
    ctx.moveTo(x, c.y + 21 * k);
    ctx.quadraticCurveTo(
      x - 22 * abre,
      (c.y + 21 * k + e.y) / 2,
      e.x - mezclar(0, 9 * kE, abre) * this.lado(giro),
      e.y - mezclar(7 * kE, 0, abre),
    );
    ctx.stroke();
    if (!soloElPalo) this.etiquetaColgada(ctx, e, giro, d.id, kE);
  }

  // ---- the ropes

  protected override sogaDeLaFila(ctx: Ctx, p: PoseDeCuerpo, cuadro: Cuadro, brillo: number): void {
    if (this.vieneDeOtroNudo(cuadro, p)) return;
    const v = this.vista!,
      { k } = this,
      nudo = this.nudo(),
      dato = cuadro.datos.find((d) => d.id === p.dato),
      estaca = cuadro.estacas.find((e) => e.numero === p.indice),
      suyo = this.sitio(v, p.lugar, p.fondo),
      { centro: c, etiqueta: e } = dato ? this.sitio(v, dato.lugar, dato.fondo) : suyo,
      t = tabla(v.tablas),
      alza = dato?.alza ?? 0,
      pie = { x: suyo.pie.x, y: suyo.pie.y + 8 * k - p.alza };
    let a: Punto, ruta: Punto[], rx: number;
    if (nudo === 'estaca') {
      const f = estaca ? this.sitio(v, estaca.lugar, estaca.fondo).estaca : suyo.estaca,
        sube = estaca?.alza ?? 0;
      a = { x: f.x, y: f.y - 9 * k - sube };
      ruta = [pie, { x: (pie.x + a.x) / 2, y: Math.max(pie.y, f.y - sube) + 5 * k }, a];
      rx = 6.4 * k;
    } else if (nudo === 'sobre') {
      a = { x: c.x, y: c.y - 18 * k - alza };
      ruta = [pie, { x: (pie.x + a.x) / 2 + 9, y: pie.y + 6 * k }, a];
      rx = 7 * k;
    } else if (nudo === 'tallo') {
      a = { x: pie.x, y: pie.y - 13 * k };
      ruta = [
        pie,
        { x: pie.x + 16 * k, y: pie.y + 3 },
        { x: pie.x + 16 * k, y: pie.y - 11 * k },
        a,
      ];
      rx = 6.4 * k;
    } else {
      const lado = 26 * 0.9 * k + 2,
        x = c.x + lado * t.a,
        y = c.y + lado * t.b - alza;
      a = { x: e.x - 9 * k, y: e.y - alza };
      ruta = [
        pie,
        { x: pie.x + 15 * k, y: pie.y + 7 * k },
        { x: x + 1, y: y - 13 * k },
        { x: x + 1, y: y + 9 * k },
        a,
      ];
      rx = 4 * k;
    }
    ctx.save();
    ctx.globalAlpha *=
      Math.min(1, p.escala) * (nudo === 'sobre' || nudo === 'etiqueta' ? (dato?.alfa ?? 0) : 1);
    pintarSoga(ctx, ruta, 3.6 * k, brillo);
    pintarNudo(ctx, a, rx, 1, 2.6 * k, brillo);
    ctx.restore();
  }

  /** While the camera goes to see the knot. */
  private cuerdaDeVuelta(
    ctx: Ctx,
    p: PoseDeCuerpo,
    s: Sitio,
    cuadro: Cuadro,
    v: Vista,
    kL: number,
    kS: number,
    kE: number,
  ): void {
    if (this.vieneDeOtroNudo(cuadro, p) || p.escala < 0.05) return;
    const nudo = this.nudo(),
      { abre } = v,
      dato = cuadro.datos.find((d) => d.id === p.dato),
      suyo = dato ? this.sitio(v, dato.lugar, dato.fondo) : s,
      pie = { x: s.pie.x, y: s.pie.y + mezclar(8, 4, abre) },
      grueso = mezclar(3.6, 7.5, abre),
      a: Punto =
        nudo === 'estaca'
          ? { x: s.estaca.x, y: s.estaca.y - 10 * kS }
          : nudo === 'sobre'
            ? { x: suyo.centro.x, y: suyo.centro.y - 20 * kL * (1 - abre) }
            : nudo === 'tallo'
              ? { x: s.pie.x, y: s.pie.y - mezclar(4, 24, abre) }
              : { x: suyo.etiqueta.x - 9 * kE * this.lado(v.tablas), y: suyo.etiqueta.y },
      rx = mezclar(6, nudo === 'sobre' ? 43 : nudo === 'etiqueta' ? 12 : 15, abre);
    ctx.globalAlpha *= Math.min(1, p.escala);
    pintarSoga(
      ctx,
      [pie, { x: (pie.x + a.x) / 2, y: Math.max(pie.y, a.y) + mezclar(5, 16, abre) }, a],
      grueso,
    );
    pintarNudo(ctx, a, rx, 1, mezclar(2.6, 7, abre));
  }

  // ---- from near

  protected override baseDeLaSoga(): Punto {
    return { x: this.W / 2, y: this.pisoD + 16 };
  }
  /** Seen from behind, what was on the left is on the right. */
  protected override anclasDelDorso(): { nudo: NudoDelHuerto; x: number; y: number; rx: number }[] {
    const x = this.W / 2,
      y = this.pisoD,
      d = this.ancho;
    return [
      { nudo: 'sobre', x: x - d + 4, y: y - 86, rx: 43 },
      { nudo: 'etiqueta', x: x - d + 38, y: y + 56, rx: 12 },
      { nudo: 'tallo', x, y: y - 12, rx: 15 },
      { nudo: 'estaca', x: x + d, y: y - 6, rx: 17 },
    ];
  }
  protected override pintarAncla(ctx: Ctx, nudo: NudoDelHuerto, cuadro: Cuadro): void {
    const v = this.vista,
      giro = v?.tablas ?? Math.PI + LADEO,
      suyo = v?.suyo ?? { x: 0, y: 0 },
      d = this.masCerca(cuadro.datos, suyo);
    if (nudo === 'estaca')
      this.poste(ctx, { x: 0, y: 24 }, giro, this.masCerca(cuadro.estacas, suyo)?.numero ?? 0, 2.4);
    if (!d) return;
    if (nudo === 'sobre') this.sobreParado(ctx, { x: 0, y: 0 }, giro, d.nombre, 52, 1.66);
    if (nudo === 'etiqueta') this.etiquetaColgada(ctx, { x: -23, y: 0 }, giro, d.id, 2.5);
  }

  // ---- the rain, that falls on the island and past it

  protected override llover(ctx: Ctx, cuanta: number): void {
    const { W, H, radio } = this,
      cam = this.vista!.cam,
      t = this.calma ? 0 : this.avance * 34;
    ctx.save();
    ctx.globalAlpha = 0.62 * cuanta;
    ctx.strokeStyle = '#dfe6f5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      // Where it falls is of the sky and not of the island: it does not go round with it.
      const sx = (azar(i + 90) - 0.5) * (W + 60),
        sy = (azar(i + 40) * 2 - 1) * (radio + 25),
        moja = Math.hypot(sx, sy) < radio - 5,
        suelo = { x: cam.c.x + sx, y: cam.c.y + sy * K + CANTERO },
        fin = moja ? suelo.y : H,
        u = (azar(i) + t * (0.8 + azar(i + 7) * 0.5)) % 1,
        y = u * (fin + 40) - 40,
        x = suelo.x + (fin - y) * 0.1;
      if (moja && u > 0.88) {
        // Where it lands, it opens.
        const r = (u - 0.88) * 60;
        ctx.moveTo(suelo.x + r, suelo.y);
        ctx.ellipse(suelo.x, suelo.y, r, r * K, 0, 0, 7);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x - 1.7, Math.min(fin, y + 17));
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---- for the keyboard

  protected override lugaresDelFrente(): readonly Lugar[] {
    const { k } = this,
      sobres = this.sobres
        .filter((s) => !s.dado)
        .map((s, i) =>
          this.enPagina(
            'sobre',
            'Sembrar ' + (s.tipo === 'lechuga' ? 'dos lechugas' : s.tipo),
            s.casa.x - 39 * this.tamanoDelSobre,
            s.casa.y - 34,
            78 * this.tamanoDelSobre,
            68,
            0,
            i,
          ),
        ),
      plantas = this.sembrando()
        ? []
        : this.fotoDelDia().map((p, i) => {
            const q = this.pie(this.sitioDe(p, i)),
              alto = this.altoDe(p) + 8;
            return this.enPagina(
              'puesto',
              'Planta ' +
                i +
                ': ' +
                p.nombre +
                (p.tipo === p.nombre ? '' : ', con cuerpo de ' + p.tipo),
              q.x - 29 * k,
              q.y - alto,
              62 * k,
              alto + 54 * k,
              0,
              i,
            );
          }),
      hoyos = this.vacios.map((h) => {
        const q = this.pie(h);
        return this.enPagina(
          'hoyo',
          'Hoyo vacío. Sembrar',
          q.x - 23 * k,
          q.y - 16 * k,
          46 * k,
          32 * k,
          0,
          h.n,
        );
      });
    return [...sobres, ...plantas, ...hoyos];
  }

  override mirar(): Record<string, unknown> {
    const { s } = this,
      px = (p: Punto): Punto => ({ x: p.x * s, y: p.y * s });
    return {
      ...super.mirar(),
      rumbo: this.rumbo,
      radio: this.radio * s,
      centro: px(this.centro),
      hoyos: this.hoyos.map((h) => ({
        n: h.n,
        ...px(this.pie(h)),
        vacio: this.vacios.includes(h),
      })),
      pies: this.fotoVisible().map((_, i) => px(this.pieDe(i))),
    };
  }
}
