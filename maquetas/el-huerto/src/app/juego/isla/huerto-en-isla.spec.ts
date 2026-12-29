/* The rules of the island, played on the real canvas: where a hole can go, what the night leaves and what comes back. */
import type { Semilla } from '../../motor/huerto.versiones';
import { Motor, type Foto, type Suceso } from '../../motor/motor';
import type { Caida } from '../huerto';
import { ALTO } from '../plantas';
import { K } from './camara';
import { HuertoEnIsla } from './huerto-en-isla';

interface Visto {
  foto: Foto;
  s: number;
  radio: number;
  centro: { x: number; y: number };
  hoyos: { n: number; x: number; y: number; vacio: boolean }[];
}
class Probado extends HuertoEnIsla {
  get ve(): Visto {
    return this.mirar() as unknown as Visto;
  }
  /** Takes one out, and says which hole it leaves. */
  sacar(lugar: number): number {
    const p = this.fotoDelDia()[lugar]!;
    this.suceder({ que: 'sale', id: p.id }, 0, 0.1);
    return p.hoyo;
  }
  /** The middle of a packet, in units of the drawing. */
  dondeEsta(i: number): { x: number; y: number } {
    const { casa, x, y } = this.sobres[i]!;
    Object.assign(x, { x: casa.x, meta: casa.x });
    Object.assign(y, { x: casa.y, meta: casa.y });
    return { ...casa };
  }
  noche3(intento: number): readonly Suceso<Semilla>[] {
    this.primera = false;
    this.intento = intento;
    return this.sucesosDeLaNoche().sucesos;
  }
  vuelven(): readonly Semilla[] {
    return this.deNuevo();
  }
  get inclinadas(): number[] {
    return this.fotoDelDia().map((p) => this.fisica(p.cuerpo).balanceo.meta);
  }
  get enElAire(): boolean {
    return this.fuera !== null || this.tirando !== null || this.enMano !== null;
  }
  estirada(lugar: number): number {
    return this.fisica(this.fotoDelDia()[lugar]!.cuerpo).ty.meta;
  }
  dejarTirada(x: number): Caida {
    const c = {
      tipo: 'papa',
      sena: 1,
      escala: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gira: 0,
      vg: 0,
      chica: 1,
      piso: 0,
      hondo: 0,
      acuesta: 0,
      quieta: true,
      alfa: 1,
      seVa: false,
      suelo: { x, y: 0 },
    };
    this.caidas.push(c);
    return c;
  }
}

let motor: Motor;
beforeAll(async () => {
  motor = await Motor.crear();
});
afterAll(() => motor.cerrar());
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

const espera = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
function empezar(): { j: Probado; lienzo: HTMLCanvasElement } {
  const lienzo = document.createElement('canvas');
  lienzo.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:700px';
  document.body.append(lienzo);
  const j = new Probado(motor, lienzo, () => undefined);
  j.empezar();
  return { j, lienzo };
}
/** From the middle of the island, in halves of it, to the page. */
const punto = (j: Probado, u: number, v: number): [number, number] => {
  const { centro, radio } = j.ve;
  return [centro.x + u * radio, centro.y + v * radio * K];
};
function dedo(lienzo: HTMLCanvasElement, tipo: string, [clientX, clientY]: [number, number]): void {
  lienzo.dispatchEvent(
    new PointerEvent(tipo, { clientX, clientY, pointerId: 1, pointerType: 'touch' }),
  );
}
function tocar(lienzo: HTMLCanvasElement, p: [number, number]): void {
  dedo(lienzo, 'pointerdown', p);
  dedo(lienzo, 'pointerup', p);
}
async function sembradas(): Promise<{ j: Probado; lienzo: HTMLCanvasElement }> {
  const h = empezar();
  for (let i = 0; i < 5; i++) h.j.darSobre(0);
  await vi.waitFor(() => expect(h.j.sembrando()).toBe(false), 3000);
  return h;
}
/** Two more, as many as there is room for: then there is one of every kind. */
async function llena(): Promise<{ j: Probado; lienzo: HTMLCanvasElement }> {
  const h = await sembradas();
  for (let v = -0.8; v <= 0.8 && h.j.ve.foto.length < 8; v += 0.2)
    for (let u = -0.8; u <= 0.8 && h.j.ve.foto.length < 8; u += 0.2) {
      const antes = h.j.ve.hoyos.length;
      tocar(h.lienzo, punto(h.j, u, v));
      if (h.j.ve.hoyos.length > antes) h.j.resembrar(h.j.ve.hoyos.at(-1)!.n);
    }
  expect(h.j.ve.foto.length).toBe(8);
  return h;
}
function separadas(j: Probado): number {
  const { hoyos, foto, s } = j.ve,
    p = foto.map((q) => hoyos.find((h) => h.n === q.hoyo)!);
  let menor = Infinity;
  p.forEach((a, i) =>
    p
      .slice(i + 1)
      .forEach((b) => (menor = Math.min(menor, Math.hypot(a.x - b.x, (a.y - b.y) / K) / s))),
  );
  return menor;
}

describe('digging and sowing', () => {
  it('leaves room between the plants, and each one has its own hole', async () => {
    const { j } = await llena();
    expect(new Set(j.ve.foto.map((p) => p.hoyo)).size).toBe(8);
    expect(separadas(j)).toBeGreaterThan(57);
  });

  it('never fills the hole where it is about to plant the first of the two lettuces', async () => {
    const { j, lienzo } = empezar();
    for (let i = 0; i < 2; i++) tocar(lienzo, punto(j, 0, 0));
    expect(j.ve.foto.map((p) => p.nombre)).toEqual(['rábano']);
    const lejos: [number, number][] = [
      [-0.72, 0],
      [0.72, 0],
      [0, 0.72],
      [0, -0.72],
    ];
    for (const [u, v] of lejos) tocar(lienzo, punto(j, u, v));
    const { hoyos } = j.ve;
    expect(hoyos.filter((h) => h.vacio).length).toBe(4);
    tocar(lienzo, [hoyos[1]!.x, hoyos[1]!.y]);
    expect(j.ve.foto.length).toBe(3);
    await espera(900);
    for (const p of j.ve.foto) expect(j.ve.hoyos.map((h) => h.n)).toContain(p.hoyo);
  });

  it('sows in the hole that is chosen with the keyboard, also while there are packets', () => {
    const { j, lienzo } = empezar();
    tocar(lienzo, punto(j, 0.3, 0.3));
    j.resembrar(j.ve.hoyos[0]!.n);
    expect(j.ve.foto.map((p) => p.nombre)).toEqual(['rábano']);
  });

  it('goes on with the ground from the keyboard after sowing', () => {
    const { j } = empezar();
    j.apuntarLaTierra(true);
    for (let i = 0; i < 4; i++) j.usarLaMira();
    expect(j.ve.foto.map((p) => p.nombre)).toEqual(['rábano', 'lechuga', 'lechuga']);
  });

  it('sows from the keyboard in the hole that was just dug, also if it opened a bit away', () => {
    const { j } = empezar();
    j.apuntarLaTierra(true);
    j.usarLaMira();
    // Too near the first hole to dig there, and too far to touch it.
    for (let i = 0; i < 2; i++) j.moverLaMira(1, 0);
    j.usarLaMira();
    expect(j.ve.hoyos.length).toBe(2);
    j.usarLaMira();
    expect(j.ve.foto.map((p) => p.hoyo)).toEqual([j.ve.hoyos[1]!.n]);
  });

  it('plants the two lettuces also when there is no room for one more hole', async () => {
    const { j, lienzo } = empezar(),
      enRueda = (n: number): [number, number] =>
        punto(j, 0.59 * Math.cos((n * Math.PI) / 7), 0.59 * Math.sin((n * Math.PI) / 7));
    tocar(lienzo, punto(j, 0, 0));
    j.darSobre(0);
    for (const n of [2, -2, 4]) {
      tocar(lienzo, enRueda(n));
      j.darSobre(1);
    }
    for (const n of [0, -4, 6, -6]) tocar(lienzo, enRueda(n));
    expect(j.ve.hoyos.length).toBe(8);
    tocar(lienzo, enRueda(0));
    expect(j.ve.foto.filter((p) => p.nombre === 'lechuga').length).toBe(2);
  });

  it('takes a packet back home if the browser takes the touch away', () => {
    const { j, lienzo } = empezar(),
      { s, x, y } = { s: j.ve.s, ...j.dondeEsta(0) };
    dedo(lienzo, 'pointerdown', [x * s, y * s]);
    dedo(lienzo, 'pointermove', punto(j, 0.2, 0.2));
    dedo(lienzo, 'pointercancel', punto(j, 0.2, 0.2));
    expect(j.enElAire).toBe(false);
    expect(j.ve.foto.length).toBe(0);
    expect(j.ve.hoyos.length).toBe(0);
  });

  it('digs nothing with a touch that the browser takes away', () => {
    const { j, lienzo } = empezar();
    dedo(lienzo, 'pointerdown', punto(j, 0.3, 0.3));
    dedo(lienzo, 'pointercancel', punto(j, 0.3, 0.3));
    expect(j.ve.hoyos.length).toBe(0);
    // The place that is suggested is still there.
    j.usarLaMira();
    expect(j.ve.hoyos.length).toBe(1);
  });
});

describe('the night on the island', () => {
  it('always leaves a plant that exists, in the hole of the one that was pulled', async () => {
    const { j } = await llena();
    // The second night always takes the first lettuce. Twice, because the numbers go up by one.
    for (const intento of [1, 1, ...Array(12).keys()]) {
      const { foto } = j.ve,
        sucesos = j.noche3(intento),
        sale = sucesos.find((s) => s.que === 'sale')!,
        entra = sucesos.find((s) => s.que === 'entra')!;
      expect(Object.keys(ALTO)).toContain(entra.dato.tipo);
      expect(entra.dato.hoyo).toBe(foto.find((p) => p.id === sale.id)!.hoyo);
      expect(foto.some((p) => p.id === entra.dato.id)).toBe(false);
      // The two lettuces are of different kinds, and it is the number that says which.
      const otra = foto.find((p) => p.nombre === 'lechuga' && p.id !== sale.id);
      if (entra.dato.tipo === 'lechuga' && otra) expect(entra.dato.id % 2).not.toBe(otra.id % 2);
    }
  });

  it('is over when the hand does something in the morning, also for who does not see the moon', async () => {
    const { j } = await sembradas();
    j.llevarLuna(1);
    await vi.waitFor(() => expect(j.ve.foto[0]!.tamano).toBe(3), 4000);
    await vi.waitFor(() => {
      j.llevarLuna(1);
      expect(j.porciento()).toBe(100);
    }, 6000);
    j.sacar(0);
    expect(j.porciento()).toBe(0);
  }, 15000);

  it('brings the first six back to their holes with another knot, and keeps what was sown later', async () => {
    const { j } = await llena(),
      antes = new Map(j.ve.foto.map((p) => [p.id, p.hoyo]));
    // One of the first six is gone, and there is another one in its hole.
    j.resembrar(j.sacar(0));
    expect(j.ve.foto.length).toBe(8);
    const vuelven = j.vuelven();
    expect(vuelven.map((p) => p.id)).toEqual([...antes.keys()]);
    for (const p of vuelven) expect(p.hoyo).toBe(antes.get(p.id));
  });
});

describe('the hand on the island', () => {
  const enLaPlanta = (j: Probado, i: number): [number, number] => {
    const { hoyos, foto } = j.ve,
      h = hoyos.find((q) => q.n === foto[i]!.hoyo)!;
    return [h.x, h.y - 5];
  };

  it('leaves the ones next to it straight when a pull is let go, or taken away', async () => {
    const { j, lienzo } = await sembradas();
    for (const fin of ['pointerup', 'pointercancel']) {
      const [x, y] = enLaPlanta(j, 1);
      dedo(lienzo, 'pointerdown', [x, y]);
      dedo(lienzo, 'pointermove', [x, y - 25]);
      await vi.waitFor(() => expect(j.inclinadas.some((n) => Math.abs(n) > 0.01)).toBe(true));
      dedo(lienzo, fin, [x, y - 25]);
      expect(j.inclinadas.every((n) => Math.abs(n) === 0)).toBe(true);
      expect(j.enElAire).toBe(false);
      expect(j.ve.foto.length).toBe(6);
    }
  });

  it('has nothing in the hand after two pulls at once, with the keyboard and the finger', async () => {
    const { j, lienzo } = await sembradas();
    for (let i = 0; i < 3; i++) j.tironDeTecla(0);
    await vi.waitFor(() => expect(j.ve.foto.length).toBe(5));
    dedo(lienzo, 'pointerdown', enLaPlanta(j, 4));
    dedo(lienzo, 'pointerup', enLaPlanta(j, 4));
    expect(j.enElAire).toBe(false);
  });

  it('keeps the rope over the same thing when the window changes size', async () => {
    const { j, lienzo } = await sembradas(),
      radio = j.ve.radio;
    j.darVuelta(true, 0);
    await vi.waitFor(() => expect(j.mirar()['haciaElNudo']).toBe(1), 3000);
    j.levantar();
    for (const ancho of ['300px', '400px']) {
      j.apuntar(1);
      const antes = j.apuntada();
      lienzo.style.width = ancho;
      await espera(120);
      j.apuntar(0);
      expect(j.apuntada()).toBe(antes);
    }
    expect(j.ve.radio).toBe(radio);
  });

  it('lets go of the one that the keyboard was pulling when another one is taken', async () => {
    const { j, lienzo } = await sembradas();
    j.tironDeTecla(0);
    await espera(60);
    const q = j.ve.hoyos.find((h) => h.n === j.ve.foto[5]!.hoyo)!;
    dedo(lienzo, 'pointerdown', [q.x, q.y - 5]);
    expect(j.estirada(0)).toBe(0);
    dedo(lienzo, 'pointerup', [q.x, q.y - 5]);
  });

  it('keeps what fell on the border there when the window changes size', async () => {
    const { j, lienzo } = await sembradas(),
      largo = (): number => j.ve.radio / j.ve.s,
      chica = largo();
    lienzo.style.width = '1200px';
    await vi.waitFor(() => expect(largo()).toBeGreaterThan(chica + 20), 2000);
    const c = j.dejarTirada(largo() - 9);
    lienzo.style.width = '400px';
    await vi.waitFor(() => expect(largo()).toBeCloseTo(chica), 2000);
    expect(c.suelo!.x).toBeLessThan(chica);
  });
});
