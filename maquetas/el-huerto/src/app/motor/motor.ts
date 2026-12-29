/* Runs what happens in a second Angular app that nobody sees, and takes down what Angular answered after each thing. */
import {
  ApplicationRef,
  Type,
  createComponent,
  createEnvironmentInjector,
  provideZonelessChangeDetection,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { Lluvia, Nacimientos, type Semilla } from './huerto.versiones';
import type { Nota } from './dibujos.versiones';

/** One place of the row, as Angular left it. */
export interface Puesto {
  /** The component that is there: two pictures with the same one have the same component. */
  readonly cuerpo: string;
  /** What it was born as. */
  readonly tipo: string;
  /** Which seed or note it was born from. */
  readonly sena: number;
  readonly tamano: number;
  /** The data that it has now. */
  readonly id: number;
  readonly nombre: string;
  /** Where that data says that it goes, or -1 if its place is only its turn in the row. */
  readonly hoyo: number;
}
export type Foto = readonly Puesto[];

/** Something that happens to a list. */
export type Suceso<T> =
  | { readonly que: 'sale'; readonly id: number }
  | { readonly que: 'llueve' }
  | { readonly que: 'entra'; readonly dato: T; readonly donde: 'adelante' | 'atras' };

export interface Lista<T> {
  readonly id: (dato: T) => number;
  /** What the rain does to one of them: a new object, as a list in a signal asks for. */
  readonly mojar: (dato: T) => T;
}
export const SEMILLAS: Lista<Semilla> = {
  id: (p) => p.id,
  mojar: (p) => ({ ...p, agua: p.agua + 1 }),
};
export const NOTAS: Lista<Nota> = { id: (n) => n.noche, mojar: (n) => ({ ...n }) };

export function aplicar<T>(de: Lista<T>, lista: readonly T[], s: Suceso<T>): readonly T[] {
  switch (s.que) {
    case 'sale':
      return lista.filter((x) => de.id(x) !== s.id);
    case 'llueve':
      return lista.map(de.mojar);
    case 'entra':
      return s.donde === 'adelante' ? [s.dato, ...lista] : [...lista, s.dato];
  }
}

export interface Corrida<T> {
  readonly pieza: Type<unknown>;
  /** The name of the signal with the list. */
  readonly campo: 'huerto' | 'notas';
  readonly de: Lista<T>;
  readonly base: readonly T[];
  readonly sucesos: readonly Suceso<T>[];
  /** So that the bodies of two lives never have the same name. */
  readonly vida: number;
}

export class Motor {
  private constructor(private readonly app: ApplicationRef) {}

  static async crear(): Promise<Motor> {
    return new Motor(await createApplication({ providers: [provideZonelessChangeDetection()] }));
  }

  /**
   * Builds the piece with its list, makes everything happen one thing at a time, and returns a picture of the start and
   * one after each thing. A twisted garden cannot be built twisted: to have it again, everything happens again.
   */
  correr<T>({ pieza, campo, de, base, sucesos, vida }: Corrida<T>): Foto[] {
    const mundo = createEnvironmentInjector([Lluvia, Nacimientos], this.app.injector),
      caja = document.createElement('div'),
      ref = createComponent(pieza, { hostElement: caja, environmentInjector: mundo }),
      lista = (ref.instance as Record<string, { set(l: readonly T[]): void }>)[campo]!,
      lluvia = mundo.get(Lluvia);
    this.app.attachView(ref.hostView);
    const fotos: Foto[] = [];
    let ahora = base;
    try {
      lista.set(ahora);
      this.app.tick();
      fotos.push(retratar(caja, vida));
      for (const s of sucesos) {
        ahora = aplicar(de, ahora, s);
        lista.set(ahora);
        if (s.que === 'llueve') lluvia.caidas.update((n) => n + 1);
        // One check per thing that happens: with a single one at the end, only the last would be seen.
        this.app.tick();
        fotos.push(retratar(caja, vida));
      }
    } finally {
      ref.destroy();
      mundo.destroy();
    }
    return fotos;
  }

  cerrar(): void {
    this.app.destroy();
  }
}

function retratar(caja: HTMLElement, vida: number): Foto {
  return Array.from(caja.querySelectorAll<HTMLElement>('[data-cuerpo]'), ({ dataset: d }) => ({
    cuerpo: vida + '.' + d['cuerpo'],
    tipo: d['tipo']!,
    sena: Number(d['sena']),
    tamano: Number(d['tamano']),
    id: Number(d['id']),
    nombre: d['nombre']!,
    hoyo: Number(d['hoyo'] ?? -1),
  }));
}
