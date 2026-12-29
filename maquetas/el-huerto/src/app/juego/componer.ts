/*
 * What is seen between two pictures that Angular left. It is a pure function of `u`: the finger takes it back and forth
 * at night, and by day the clock takes it once. It decides nothing: who stays, who goes and who is born comes in the
 * pictures.
 */
import type { Foto, Puesto } from '../motor/motor';
import { mezclar, rebote, suave, tramo } from './muelle';
import type { Punto } from './soga';

export type Paso =
  | { readonly que: 'sale'; readonly id: number }
  | { readonly que: 'llueve' }
  | { readonly que: 'entra'; readonly donde: 'adelante' | 'atras' }
  /** The knot changed: another component, and everybody in it is new. */
  | { readonly que: 'nace' };

export interface PoseDeCuerpo {
  readonly cuerpo: string;
  readonly tipo: string;
  readonly sena: number;
  /** Which one of the list it is. */
  readonly indice: number;
  /** Where it is: across, and to the front. In a row, the first one is its turn and the other is 0. */
  lugar: number;
  fondo: number;
  alza: number;
  escala: number;
  tamano: number;
  /** How much something that nobody sees is pulling from it, from 0 to 1. */
  readonly estira: number;
  /** The data that this body has. */
  readonly dato: number;
}
export interface PoseDeDato {
  readonly id: number;
  readonly nombre: string;
  lugar: number;
  fondo: number;
  alza: number;
  alfa: number;
}
/** The numbers of the turns, from 0 and without gaps: there are as many as things in the list. */
export interface PoseDeEstaca {
  readonly numero: number;
  lugar: number;
  fondo: number;
  alza: number;
  alfa: number;
}
export interface Cuadro {
  readonly cuerpos: PoseDeCuerpo[];
  readonly datos: PoseDeDato[];
  readonly estacas: PoseDeEstaca[];
  /** What was pulled out and is already in the air: `f` goes from 0 to 1. */
  readonly saliente: {
    readonly puesto: Puesto;
    readonly lugar: number;
    readonly fondo: number;
    readonly f: number;
    readonly conCuerpo: boolean;
  } | null;
  readonly lluvia: number;
  readonly viento: number;
}

/** The moment in which it comes out. By day the hand does what is before. */
export const PLOP = 0.28;

/** Where one of the picture goes. */
export type DondeVa = (p: Puesto, i: number) => Punto;
export const enFila: DondeVa = (_, i) => ({ x: i, y: 0 });

export function quieto(foto: Foto, sitio: DondeVa = enFila): Cuadro {
  const s = foto.map(sitio);
  return {
    cuerpos: foto.map((p, i) => ({
      cuerpo: p.cuerpo,
      tipo: p.tipo,
      sena: p.sena,
      dato: p.id,
      indice: i,
      lugar: s[i]!.x,
      fondo: s[i]!.y,
      alza: 0,
      escala: 1,
      tamano: p.tamano,
      estira: 0,
    })),
    datos: foto.map((p, i) => ({
      id: p.id,
      nombre: p.nombre,
      lugar: s[i]!.x,
      fondo: s[i]!.y,
      alza: 0,
      alfa: 1,
    })),
    estacas: s.map((q, i) => ({ numero: i, lugar: q.x, fondo: q.y, alza: 0, alfa: 1 })),
    saliente: null,
    lluvia: 0,
    viento: 0,
  };
}

interface Opciones {
  /** What was pulled comes out again in its place if its body is still there. */
  readonly resurge: boolean;
  readonly calma: boolean;
  readonly sitio?: DondeVa;
}

export function componer(
  de: Foto,
  a: Foto,
  paso: Paso,
  u: number,
  { resurge, calma, sitio = enFila }: Opciones,
): Cuadro {
  const k = paso.que === 'sale' ? de.findIndex((p) => p.id === paso.id) : -1,
    brotar = calma ? suave : rebote,
    // First what was touched, and then what depends on it, one after the other.
    mover = (i: number): number => {
      if (paso.que === 'sale')
        return suave(tramo(u, 0.34 + 0.055 * (i - k - 1), 0.54 + 0.055 * (i - k - 1)));
      if (paso.que === 'entra') return suave(tramo(u, 0.1 + 0.06 * i, 0.32 + 0.06 * i));
      return suave(tramo(u, 0.1 + 0.04 * i, 0.4 + 0.04 * i));
    },
    morir = (i: number): number => {
      const desde =
        paso.que === 'sale'
          ? 0.37 + 0.055 * (i - k - 1)
          : paso.que === 'llueve'
            ? 0.24 + 0.035 * i
            : 0.02 + 0.03 * i;
      return suave(tramo(u, desde, desde + 0.17));
    },
    nacer = (j: number): number => {
      const desde =
        paso.que === 'llueve'
          ? 0.44 + 0.035 * j
          : paso.que === 'nace'
            ? 0.26 + 0.07 * j
            : 0.36 + 0.04 * j;
      // However many there are, the last one is whole at the end.
      return brotar(tramo(u, Math.min(desde, 0.62), Math.min(desde, 0.62) + 0.36));
    },
    salto = (t: number, alto: number): number => (calma ? 0 : Math.sin(Math.PI * t) * alto),
    antes = de.map(sitio),
    luego = a.map(sitio),
    otro = (p: Punto, q: Punto): boolean => p.x !== q.x || p.y !== q.y,
    // The further it goes, the higher it jumps.
    lejos = (p: Punto, q: Punto): number => Math.min(30, Math.hypot(p.x - q.x, p.y - q.y) * 0.17);

  const cuerpos: PoseDeCuerpo[] = [];
  let conCuerpo = false;
  de.forEach((p, i) => {
    const j = a.findIndex((q) => q.cuerpo === p.cuerpo),
      sigue = j >= 0;
    if (i === k && !sigue) conCuerpo = true;
    if (i === k && !sigue && u >= PLOP) return;
    const desde = antes[i]!,
      hasta = sigue ? luego[j]! : desde,
      cambia = otro(desde, hasta),
      // What was pulled out and comes out again does it where its data is now.
      t = !cambia ? 0 : i === k && u >= PLOP ? 1 : mover(i);
    let escala = sigue || i === k ? 1 : 1 - morir(i);
    const tira = i === k && (resurge || !sigue);
    if (tira && u >= PLOP) escala = brotar(tramo(u, 0.37, 0.66));
    if (escala <= 0.001) return;
    cuerpos.push({
      cuerpo: p.cuerpo,
      tipo: p.tipo,
      sena: p.sena,
      dato: sigue && u > (i === k && cambia ? PLOP : 0.5) ? a[j]!.id : p.id,
      indice: sigue && u > 0.5 ? j : i,
      lugar: mezclar(desde.x, hasta.x, t),
      fondo: mezclar(desde.y, hasta.y, t),
      alza: salto(t, 13 + lejos(desde, hasta)),
      escala,
      tamano: sigue
        ? mezclar(p.tamano, a[j]!.tamano, suave(tramo(u, 0.2 + 0.02 * i, 0.8 + 0.02 * i)))
        : p.tamano,
      estira: tira && u < PLOP ? u / PLOP : 0,
    });
  });
  a.forEach((q, j) => {
    if (de.some((p) => p.cuerpo === q.cuerpo)) return;
    const escala = nacer(j);
    if (escala > 0.001)
      cuerpos.push({
        cuerpo: q.cuerpo,
        tipo: q.tipo,
        sena: q.sena,
        dato: q.id,
        indice: j,
        lugar: luego[j]!.x,
        fondo: luego[j]!.y,
        alza: 0,
        escala,
        tamano: q.tamano,
        estira: 0,
      });
  });

  const datos: PoseDeDato[] = [];
  de.forEach((p, i) => {
    const j = a.findIndex((q) => q.id === p.id),
      desde = antes[i]!;
    if (j < 0) {
      const t = paso.que === 'sale' ? tramo(u, PLOP, PLOP + 0.14) : tramo(u, 0, 0.2);
      if (t < 1)
        datos.push({
          id: p.id,
          nombre: p.nombre,
          lugar: desde.x,
          fondo: desde.y,
          alza: t * 26,
          alfa: 1 - t,
        });
      return;
    }
    const hasta = luego[j]!,
      t = otro(desde, hasta) ? mover(i) : 0;
    datos.push({
      id: p.id,
      nombre: p.nombre,
      lugar: mezclar(desde.x, hasta.x, t),
      fondo: mezclar(desde.y, hasta.y, t),
      alza: salto(t, 7),
      alfa: 1,
    });
  });
  a.forEach((q, j) => {
    if (de.some((p) => p.id === q.id)) return;
    const desde = paso.que === 'nace' ? 0.16 + 0.05 * j : 0.06,
      t = tramo(u, desde, desde + 0.26);
    if (t > 0)
      datos.push({
        id: q.id,
        nombre: q.nombre,
        lugar: luego[j]!.x,
        fondo: luego[j]!.y,
        alza: calma ? 0 : (1 - brotar(t)) * 46,
        alfa: Math.min(1, t * 2.4),
      });
  });

  // The number is of the turn: with one less, each one goes to the next place and the last number is left over.
  const estacas: PoseDeEstaca[] = [];
  for (let i = 0; i < Math.max(de.length, a.length); i++) {
    const desde = antes[i],
      hasta = luego[i];
    if (desde && hasta) {
      const t = otro(desde, hasta) ? mover(i) : 0;
      estacas.push({
        numero: i,
        lugar: mezclar(desde.x, hasta.x, t),
        fondo: mezclar(desde.y, hasta.y, t),
        alza: salto(t, 13 + lejos(desde, hasta)),
        alfa: 1,
      });
    } else if (desde) {
      const t = morir(i);
      if (t < 1) estacas.push({ numero: i, lugar: desde.x, fondo: desde.y, alza: 0, alfa: 1 - t });
    } else {
      const t = brotar(tramo(u, 0.12, 0.4));
      if (t > 0) estacas.push({ numero: i, lugar: hasta!.x, fondo: hasta!.y, alza: 0, alfa: t });
    }
  }

  return {
    cuerpos,
    datos,
    estacas,
    saliente:
      k >= 0 && u >= PLOP && u < 0.62
        ? {
            puesto: de[k]!,
            lugar: antes[k]!.x,
            fondo: antes[k]!.y,
            f: tramo(u, PLOP, 0.62),
            conCuerpo: conCuerpo || resurge,
          }
        : null,
    lluvia: paso.que === 'llueve' ? Math.min(tramo(u, 0, 0.14), 1 - tramo(u, 0.86, 1)) : 0,
    viento: paso.que === 'sale' ? Math.min(tramo(u, 0, 0.12), 1 - tramo(u, 0.5, 0.75)) : 0,
  };
}
