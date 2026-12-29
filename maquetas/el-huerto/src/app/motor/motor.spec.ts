/* Nothing breaks on the screen that does not break here first. */
import { NOTAS, Motor, SEMILLAS, type Foto, type Suceso } from './motor';
import {
  VERSIONES_DEL_HUERTO,
  type NudoDelHuerto,
  type Planta,
  type Semilla,
} from './huerto.versiones';
import { VERSIONES_DE_LA_PARED, type NudoDeLosDibujos, type Nota } from './dibujos.versiones';

const s = (id: number, tipo: Planta): Semilla => ({ id, tipo, agua: 0 });
const FILA = [
  s(31, 'rábano'),
  s(12, 'lechuga'),
  s(47, 'lechuga'),
  s(8, 'zanahoria'),
  s(25, 'papa'),
  s(60, 'tomate'),
];
const sale = (id: number): Suceso<Semilla> => ({ que: 'sale', id });
const LLUEVE: Suceso<never> = { que: 'llueve' };
const entra = (donde: 'adelante' | 'atras'): Suceso<Semilla> => ({
  que: 'entra',
  dato: s(71, 'cebolla'),
  donde,
});

let motor: Motor;
beforeAll(async () => {
  motor = await Motor.crear();
});
afterAll(() => motor.cerrar());
// The development build complains on purpose about repeated keys and about lists that are born again.
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

const correr = (nudo: NudoDelHuerto, ...sucesos: Suceso<Semilla>[]): Foto[] =>
  motor.correr({
    pieza: VERSIONES_DEL_HUERTO[nudo].pieza,
    campo: 'huerto',
    de: SEMILLAS,
    base: FILA,
    sucesos,
    vida: 1,
  });
const ajenos = (f: Foto): number => f.filter((p) => p.sena !== p.id).length;
const nuevos = (a: Foto, b: Foto): number =>
  b.filter((p) => !a.some((q) => q.cuerpo === p.cuerpo)).length;
const cuerpos = (f: Foto): string => f.map((p) => p.tipo).join(' ');
const nombres = (f: Foto): string => f.map((p) => p.nombre).join(' ');

describe('el huerto', () => {
  it('starts with each plant in its body', () => {
    for (const nudo of ['estaca', 'sobre', 'tallo', 'etiqueta'] as const) {
      const [f] = correr(nudo);
      expect(f!.length).toBe(6);
      expect(ajenos(f!)).toBe(0);
    }
  });

  it('tied to the stake: you pull the first one and the one at the tip is gone', () => {
    const [a, b] = correr('estaca', sale(31));
    expect(nombres(b!)).toBe('lechuga lechuga zanahoria papa tomate');
    expect(cuerpos(b!)).toBe('rábano lechuga lechuga zanahoria papa');
    expect(b!.map((p) => p.cuerpo)).toEqual(a!.slice(0, 5).map((p) => p.cuerpo));
    expect(ajenos(b!)).toBe(5);
  });

  it('tied to the stake: only the last one can go', () => {
    expect(ajenos(correr('estaca', sale(60))[1]!)).toBe(0);
    expect(ajenos(correr('estaca', sale(12))[1]!)).toBe(4);
    expect(ajenos(correr('estaca', LLUEVE)[1]!)).toBe(0);
    expect(ajenos(correr('estaca', entra('adelante'))[1]!)).toBe(6);
    expect(ajenos(correr('estaca', entra('atras'))[1]!)).toBe(0);
  });

  it('tied to the packet: it holds until the first lettuce goes, and the other one keeps its body', () => {
    for (const id of [31, 47, 8, 25, 60]) expect(ajenos(correr('sobre', sale(id))[1]!)).toBe(0);
    const [a, b] = correr('sobre', sale(12));
    expect(ajenos(b!)).toBe(1);
    const queda = b!.find((p) => p.nombre === 'lechuga')!;
    expect(queda.id).toBe(47);
    expect(queda.sena).toBe(12);
    expect(queda.cuerpo).toBe(a![1]!.cuerpo);
  });

  it('tied to the stem: the rain makes all of them be born again, and they never grow', () => {
    const [a, b, c] = correr('tallo', LLUEVE, LLUEVE);
    expect(nuevos(a!, b!)).toBe(6);
    expect(nuevos(b!, c!)).toBe(6);
    expect(c!.every((p) => p.tamano === 0)).toBe(true);
    expect(ajenos(correr('tallo', sale(12))[1]!)).toBe(0);
  });

  it('with any other knot the rain makes them grow', () => {
    for (const nudo of ['estaca', 'sobre', 'etiqueta'] as const) {
      const f = correr(nudo, LLUEVE, LLUEVE, LLUEVE, LLUEVE);
      expect(nuevos(f[0]!, f[4]!)).toBe(0);
      expect(f.map((x) => x[0]!.tamano)).toEqual([0, 1, 2, 3, 3]);
    }
  });

  it('tied to the tag: it always holds', () => {
    for (const p of FILA) {
      const f = correr('etiqueta', sale(p.id), LLUEVE, entra('atras'), entra('adelante'));
      for (const x of f.slice(0, 4)) expect(ajenos(x)).toBe(0);
      expect(f[1]!.every((q) => f[0]!.some((r) => r.cuerpo === q.cuerpo && r.id === q.id))).toBe(
        true,
      );
    }
  });

  // Why the night plants at the tip and not in front, as the first design said.
  it('a plant that sprouts in front puts back in place what the pull had moved', () => {
    const lechugas = (f: Foto): string =>
      f
        .filter((p) => p.nombre === 'lechuga')
        .map((p) => p.tipo)
        .join(' ');
    const adelante = correr('estaca', sale(31), LLUEVE, entra('adelante')).at(-1)!;
    expect(lechugas(adelante)).toBe('lechuga lechuga');
    const atras = correr('estaca', sale(31), LLUEVE, entra('atras')).at(-1)!;
    expect(lechugas(atras)).toBe('rábano lechuga');
    expect(ajenos(atras)).toBe(5);
  });

  it('the code that is shown is the one that runs', () => {
    for (const v of Object.values(VERSIONES_DEL_HUERTO))
      expect(v.codigo).toContain('track ' + v.llave + ')');
  });

  // The garden where whoever plays chooses the holes: the place is of the seed, and what moves is the body.
  it('with a place of its own in each seed, only the tag leaves every body where it was planted', () => {
    const base = FILA.map((p, i) => ({ ...p, hoyo: [40, 11, 72, 5, 93, 28][i]! })),
      donde = (
        nudo: NudoDelHuerto,
        ...sucesos: Suceso<Semilla>[]
      ): [Map<string, number>, Map<string, number>] => {
        const f = motor.correr({
            pieza: VERSIONES_DEL_HUERTO[nudo].pieza,
            campo: 'huerto',
            de: SEMILLAS,
            base,
            sucesos,
            vida: 1,
          }),
          por = (x: Foto): Map<string, number> => new Map(x.map((p) => [p.tipo + p.sena, p.hoyo]));
        return [por(f[0]!), por(f.at(-1)!)];
      };
    const [antes, estaca] = donde('estaca', sale(31));
    // Each one goes to the hole of the next one, the last one is gone and the hole of the pulled one is empty.
    expect([...estaca]).toEqual([
      ['rábano31', 11],
      ['lechuga12', 72],
      ['lechuga47', 5],
      ['zanahoria8', 93],
      ['papa25', 28],
    ]);
    expect([...estaca.values()]).not.toContain(antes.get('rábano31'));
    for (const p of base) {
      const [a, b] = donde('etiqueta', sale(p.id));
      expect(b.size).toBe(5);
      for (const [cuerpo, hoyo] of b) expect(hoyo).toBe(a.get(cuerpo));
    }
    const [, sobre] = donde('sobre', sale(12));
    expect(sobre.get('lechuga12')).toBe(72);
    expect(sobre.has('lechuga47')).toBe(false);
    for (const cuerpo of ['rábano31', 'zanahoria8', 'papa25', 'tomate60'])
      expect(sobre.get(cuerpo)).toBe(antes.get(cuerpo));
  });

  it('a row has no places of its own', () => {
    expect(correr('estaca')[0]!.every((p) => p.hoyo === -1)).toBe(true);
  });

  it('gives the same names to the same bodies when it runs again', () => {
    const que = [sale(31), LLUEVE, entra('atras')];
    expect(correr('tallo', ...que)).toEqual(correr('tallo', ...que));
  });

  it('a long life ends as it began, if everything that came is gone', () => {
    const vida: Suceso<Semilla>[] = [];
    for (let k = 0; k < 30; k++)
      vida.push(LLUEVE, { que: 'entra', dato: s(100 + k, 'maíz'), donde: 'atras' }, sale(100 + k));
    const f = correr('etiqueta', ...vida);
    expect(f.length).toBe(91);
    expect(f.at(-1)!.map((p) => p.cuerpo)).toEqual(f[0]!.map((p) => p.cuerpo));
    expect(ajenos(f.at(-1)!)).toBe(0);
  });
});

describe('los dibujos de la pared', () => {
  const PARED: Nota[] = [
    { noche: 2588, texto: 'Llegué. Qué vista.' },
    { noche: 2231, texto: 'Gracias.' },
    { noche: 2230, texto: 'Gracias.' },
    { noche: 2410, texto: 'Dejé leña.' },
    { noche: 2104, texto: 'Saqué agua.' },
  ];
  const LLEGA: Suceso<Nota> = {
    que: 'entra',
    dato: { noche: 2602, texto: 'Dormí bien.' },
    donde: 'adelante',
  };
  const pared = (nudo: NudoDeLosDibujos, ...sucesos: Suceso<Nota>[]): Foto[] =>
    motor.correr({
      pieza: VERSIONES_DE_LA_PARED[nudo].pieza,
      campo: 'notas',
      de: NOTAS,
      base: PARED,
      sucesos,
      vida: 1,
    });

  it('tied to the nail: a note comes in on top and every drawing stays on the one next to it', () => {
    const f = pared('clavo', LLEGA)[1]!;
    // The sixth drawing is new, and it is born from the last note: it is the only one that fits.
    expect(ajenos(f)).toBe(5);
    expect(f.slice(0, 5).map((p) => p.sena)).toEqual([2588, 2231, 2230, 2410, 2104]);
  });

  it('tied to what it says: the wind takes the first «Gracias.» and the other loses its drawing', () => {
    expect(ajenos(pared('texto', LLEGA)[1]!)).toBe(0);
    for (const id of [2588, 2230, 2410, 2104])
      expect(ajenos(pared('texto', LLEGA, { que: 'sale', id })[2]!)).toBe(0);
    const f = pared('texto', LLEGA, { que: 'sale', id: 2231 })[2]!;
    expect(f.filter((p) => p.sena !== p.id).map((p) => [p.id, p.sena])).toEqual([[2230, 2231]]);
  });

  it('tied to what it says, with another note between the two «Gracias.», it comes out right by chance', () => {
    const separadas = [PARED[1]!, PARED[0]!, PARED[2]!, PARED[3]!];
    const f = motor.correr({
      pieza: VERSIONES_DE_LA_PARED.texto.pieza,
      campo: 'notas',
      de: NOTAS,
      base: separadas,
      sucesos: [{ que: 'sale', id: 2231 }],
      vida: 1,
    })[1]!;
    expect(ajenos(f)).toBe(0);
  });

  it('tied to the night in the corner: each one with its own', () => {
    for (const { noche } of PARED)
      for (const f of pared('noche', LLEGA, { que: 'sale', id: noche })) expect(ajenos(f)).toBe(0);
  });
});
