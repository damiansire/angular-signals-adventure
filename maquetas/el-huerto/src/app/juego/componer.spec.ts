/* The drawing cannot say anything that Angular did not answer: it starts and ends exactly on its pictures. */
import { Motor, SEMILLAS, type Foto, type Suceso } from '../motor/motor';
import { VERSIONES_DEL_HUERTO, type NudoDelHuerto, type Semilla } from '../motor/huerto.versiones';
import { PLOP, componer, enFila, quieto, type Cuadro, type DondeVa } from './componer';

const FILA = (['rábano', 'lechuga', 'lechuga', 'zanahoria', 'papa', 'tomate'] as const).map(
  (tipo, i): Semilla => ({ id: i + 10, tipo, agua: 0, hoyo: i }),
);
/** Six holes anywhere, and a seventh for what sprouts. */
const HOYOS = [
  [-80, 5],
  [-20, -70],
  [44, -66],
  [90, 12],
  [-18, 60],
  [51, 71],
  [0, 0],
] as const;
const enSuHoyo: DondeVa = (p) => ({ x: HOYOS[p.hoyo]![0], y: HOYOS[p.hoyo]![1] });
const POSIBLES: readonly Suceso<Semilla>[] = [
  ...FILA.map((p) => ({ que: 'sale', id: p.id }) as const),
  { que: 'llueve' },
  { que: 'entra', dato: { id: 99, tipo: 'maíz', agua: 0, hoyo: 6 }, donde: 'atras' },
  { que: 'entra', dato: { id: 98, tipo: 'cebolla', agua: 0, hoyo: 6 }, donde: 'adelante' },
];
const visto = (c: Cuadro): string =>
  JSON.stringify([
    c.cuerpos
      .map((p) => [
        p.cuerpo,
        p.tipo,
        p.dato,
        p.indice,
        +p.lugar.toFixed(3),
        +p.fondo.toFixed(3),
        +p.tamano.toFixed(3),
        +p.escala.toFixed(3),
      ])
      .sort(),
    c.datos.map((d) => [d.id, +d.lugar.toFixed(3), +d.fondo.toFixed(3), +d.alfa.toFixed(3)]).sort(),
    c.estacas
      .map((e) => [e.numero, +e.lugar.toFixed(3), +e.fondo.toFixed(3), +e.alfa.toFixed(3)])
      .sort(),
  ]);

let motor: Motor;
beforeAll(async () => {
  motor = await Motor.crear();
});
afterAll(() => motor.cerrar());
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

for (const nudo of Object.keys(VERSIONES_DEL_HUERTO) as NudoDelHuerto[])
  it('with ' + nudo + ', what is drawn starts and ends on what Angular answered', () => {
    for (const s of POSIBLES)
      for (const [calma, sitio] of [
        [false, enFila],
        [true, enFila],
        [false, enSuHoyo],
        [true, enSuHoyo],
      ] as const) {
        const [a, b] = motor.correr({
            pieza: VERSIONES_DEL_HUERTO[nudo].pieza,
            campo: 'huerto',
            de: SEMILLAS,
            base: FILA,
            sucesos: [s],
            vida: 1,
          }),
          o = { resurge: true, calma, sitio };
        expect(visto(componer(a!, b!, s, 0, o))).toBe(visto(quieto(a!, sitio)));
        expect(visto(componer(a!, b!, s, 1, o))).toBe(visto(quieto(b!, sitio)));
      }
  });

it('ends on its last picture also with eight, and when all of them are born again', () => {
  const ocho = [
      ...FILA,
      { id: 30, tipo: 'cebolla', agua: 0 },
      { id: 31, tipo: 'maíz', agua: 0 },
    ] as const,
    correr = (vida: number, ...sucesos: Suceso<Semilla>[]): Foto[] =>
      motor.correr({
        pieza: VERSIONES_DEL_HUERTO.tallo.pieza,
        campo: 'huerto',
        de: SEMILLAS,
        base: ocho,
        sucesos,
        vida,
      }),
    [antes, mojadas] = correr(1, { que: 'llueve' }),
    [otras] = correr(2);
  for (const calma of [false, true]) {
    const o = { resurge: true, calma };
    expect(visto(componer(antes!, mojadas!, { que: 'llueve' }, 1, o))).toBe(
      visto(quieto(mojadas!)),
    );
    expect(visto(componer(antes!, otras!, { que: 'nace' }, 1, o))).toBe(visto(quieto(otras!)));
  }
});

it('with a hole for each one, the signs never move: the bodies and the numbers do', () => {
  const s = POSIBLES[0]!,
    [a, b] = motor.correr({
      pieza: VERSIONES_DEL_HUERTO.estaca.pieza,
      campo: 'huerto',
      de: SEMILLAS,
      base: FILA,
      sucesos: [s],
      vida: 1,
    }),
    mirar = (u: number): Cuadro =>
      componer(a!, b!, s, u, { resurge: true, calma: false, sitio: enSuHoyo });
  for (let u = 0; u <= 1; u += 0.05)
    for (const d of mirar(u).datos) {
      const [x, y] = HOYOS[FILA.findIndex((p) => p.id === d.id)]!;
      expect([d.lugar, d.fondo]).toEqual([x, y]);
    }
  // The one that was pulled comes out again in the hole of the next one, and not in its own.
  const sale = mirar(PLOP + 0.12).cuerpos.find((p) => p.tipo === 'rábano')!;
  expect([sale.lugar, sale.fondo]).toEqual([...HOYOS[1]!]);
  // Each body goes with its number, all the way.
  for (let u = 0.3; u <= 1; u += 0.05) {
    const c = mirar(u);
    for (const p of c.cuerpos.filter(
      (q) => q.tipo !== 'rábano' && q.escala === 1 && q.indice < b!.length,
    )) {
      const e = c.estacas.find((q) => q.numero === p.indice)!;
      expect([e.lugar, e.fondo]).toEqual([p.lugar, p.fondo]);
    }
  }
});
