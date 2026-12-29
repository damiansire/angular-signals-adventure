/* The garden, once per knot. Each version is compiled by Angular: the string that the game shows is the template. */
import { Component, Injectable, OnInit, Type, inject, input, signal } from '@angular/core';

export type Planta = 'rábano' | 'lechuga' | 'zanahoria' | 'papa' | 'tomate' | 'cebolla' | 'maíz';

export interface Semilla {
  readonly id: number;
  readonly tipo: Planta;
  /** What the rain writes. Nobody shows it: it is what makes the rain change the list. */
  readonly agua: number;
  /** The hole where it was planted, when whoever plays chooses it. It is of the seed, not of the row. */
  readonly hoyo?: number;
}

export type NudoDelHuerto = 'estaca' | 'sobre' | 'tallo' | 'etiqueta';

const ESTACA = `@for (p of huerto(); track $index) {
  <app-planta [p]="p" />
}`;
const SOBRE = `@for (p of huerto(); track p.tipo) {
  <app-planta [p]="p" />
}`;
const TALLO = `@for (p of huerto(); track p) {
  <app-planta [p]="p" />
}`;
const ETIQUETA = `@for (p of huerto(); track p.id) {
  <app-planta [p]="p" />
}`;

/** Counts the rains, for whoever wants to grow with them. */
@Injectable()
export class Lluvia {
  readonly caidas = signal(0);
}

/** Numbers the bodies in the order that Angular makes them. */
@Injectable()
export class Nacimientos {
  private cuantos = 0;
  siguiente(): number {
    return this.cuantos++;
  }
}

/** How many rains a body keeps growing for. */
export const ADULTA = 3;

/**
 * A plant keeps its body inside: it takes it from the seed when it is born, and never again. The name it shows is the
 * seed it has now. The attributes are the only thing that the drawing reads.
 */
@Component({
  selector: 'app-planta',
  template: '{{ p().tipo }}',
  host: {
    '[attr.data-cuerpo]': 'cuerpo',
    '[attr.data-tipo]': 'nacio.tipo',
    '[attr.data-sena]': 'nacio.id',
    '[attr.data-tamano]': 'tamano()',
    '[attr.data-id]': 'p().id',
    '[attr.data-nombre]': 'p().tipo',
    '[attr.data-hoyo]': 'p().hoyo ?? null',
  },
})
export class PlantaDelHuerto implements OnInit {
  readonly p = input.required<Semilla>();
  private readonly lluvia = inject(Lluvia);
  private readonly secas = this.lluvia.caidas();
  readonly cuerpo = inject(Nacimientos).siguiente();
  nacio!: Semilla;

  ngOnInit(): void {
    this.nacio = this.p();
  }
  tamano(): number {
    return Math.min(ADULTA, this.lluvia.caidas() - this.secas);
  }
}

@Component({ selector: 'app-huerto-estaca', imports: [PlantaDelHuerto], template: ESTACA })
class HuertoEstaca {
  readonly huerto = signal<readonly Semilla[]>([]);
}
@Component({ selector: 'app-huerto-sobre', imports: [PlantaDelHuerto], template: SOBRE })
class HuertoSobre {
  readonly huerto = signal<readonly Semilla[]>([]);
}
@Component({ selector: 'app-huerto-tallo', imports: [PlantaDelHuerto], template: TALLO })
class HuertoTallo {
  readonly huerto = signal<readonly Semilla[]>([]);
}
@Component({ selector: 'app-huerto-etiqueta', imports: [PlantaDelHuerto], template: ETIQUETA })
class HuertoEtiqueta {
  readonly huerto = signal<readonly Semilla[]>([]);
}

export interface Version<T> {
  readonly pieza: Type<{ readonly huerto: { set(l: readonly T[]): void } }>;
  /** The code of the piece, word by word. */
  readonly codigo: string;
  /** What comes after `track`. */
  readonly llave: string;
}

export const VERSIONES_DEL_HUERTO: Readonly<Record<NudoDelHuerto, Version<Semilla>>> = {
  estaca: { pieza: HuertoEstaca, codigo: ESTACA, llave: '$index' },
  sobre: { pieza: HuertoSobre, codigo: SOBRE, llave: 'p.tipo' },
  tallo: { pieza: HuertoTallo, codigo: TALLO, llave: 'p' },
  etiqueta: { pieza: HuertoEtiqueta, codigo: ETIQUETA, llave: 'p.id' },
};
