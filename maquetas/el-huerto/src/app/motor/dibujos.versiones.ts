/* The wall of notes, once per knot. Same shape as the garden, so the same night can run on it. */
import { Component, OnInit, Type, inject, input, signal } from '@angular/core';
import { Nacimientos } from './huerto.versiones';

export type Trazo =
  'balde' | 'leño' | 'flor' | 'gato' | 'luna' | 'taza' | 'estrella' | 'casa' | 'zapato' | 'nube';

export interface Nota {
  /** The night that is written in the corner. */
  readonly noche: number;
  readonly texto: string;
}

export type NudoDeLosDibujos = 'clavo' | 'texto' | 'noche';

const CLAVO = `@for (n of notas(); track $index) {
  <app-dibujo [n]="n" />
}`;
const TEXTO = `@for (n of notas(); track n.texto) {
  <app-dibujo [n]="n" />
}`;
const NOCHE = `@for (n of notas(); track n.noche) {
  <app-dibujo [n]="n" />
}`;

/** What Angie drew on the note of each night. */
export const TRAZOS: Readonly<Record<number, Trazo>> = {
  2104: 'balde',
  2230: 'flor',
  2231: 'gato',
  2410: 'leño',
  2588: 'luna',
  2602: 'taza',
  2617: 'zapato',
  2640: 'estrella',
  2655: 'casa',
  2671: 'nube',
};

@Component({
  selector: 'app-dibujo',
  template: '{{ n().texto }}',
  host: {
    '[attr.data-cuerpo]': 'cuerpo',
    '[attr.data-tipo]': 'trazo',
    '[attr.data-sena]': 'sena',
    '[attr.data-tamano]': '3',
    '[attr.data-id]': 'n().noche',
    '[attr.data-nombre]': 'n().texto',
  },
})
export class DibujoDeLaPared implements OnInit {
  readonly n = input.required<Nota>();
  readonly cuerpo = inject(Nacimientos).siguiente();
  trazo!: Trazo;
  sena!: number;

  ngOnInit(): void {
    this.sena = this.n().noche;
    this.trazo = TRAZOS[this.sena] ?? 'nube';
  }
}

@Component({ selector: 'app-pared-clavo', imports: [DibujoDeLaPared], template: CLAVO })
class ParedClavo {
  readonly notas = signal<readonly Nota[]>([]);
}
@Component({ selector: 'app-pared-texto', imports: [DibujoDeLaPared], template: TEXTO })
class ParedTexto {
  readonly notas = signal<readonly Nota[]>([]);
}
@Component({ selector: 'app-pared-noche', imports: [DibujoDeLaPared], template: NOCHE })
class ParedNoche {
  readonly notas = signal<readonly Nota[]>([]);
}

export interface VersionDeLaPared {
  readonly pieza: Type<{ readonly notas: { set(l: readonly Nota[]): void } }>;
  readonly codigo: string;
  readonly llave: string;
}

export const VERSIONES_DE_LA_PARED: Readonly<Record<NudoDeLosDibujos, VersionDeLaPared>> = {
  clavo: { pieza: ParedClavo, codigo: CLAVO, llave: '$index' },
  texto: { pieza: ParedTexto, codigo: TEXTO, llave: 'n.texto' },
  noche: { pieza: ParedNoche, codigo: NOCHE, llave: 'n.noche' },
};
