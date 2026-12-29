/* The page: the canvas, and on top of it what has to exist for the keyboard and for who does not see it. */
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Motor } from './motor/motor';
import type { Lugar } from './juego/juego';
import { Huerto } from './juego/huerto';
import { HuertoEnIsla } from './juego/isla/huerto-en-isla';
import { ParedEnIsla } from './juego/isla/pared-en-isla';
import { Pared } from './juego/pared';
import { crearAnotador } from './partida';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(document:keydown.escape)': 'juego()?.cancelar()',
    '(document:keydown)': 'conTeclado = true',
    '(document:pointerdown)': 'conTeclado = false',
    '(document:focusin)': 'otroFoco($event)',
    '[style.--e]': 'agranda()',
  },
})
export class App {
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  protected readonly juego = signal<Huerto | Pared | null>(null);
  protected readonly esLaPared = location.pathname.endsWith('/dibujos');
  /** The one where one digs where one wants, and the camera goes round. */
  protected readonly isla = computed(() => {
    const j = this.juego();
    return j instanceof HuertoEnIsla ? j : null;
  });
  /** The first versions, flat: they are kept to compare. */
  protected readonly esPlano = location.pathname.startsWith('/2d');
  /** Which one has the keyboard on it, to say what the keys do. */
  protected readonly foco = signal<number | null>(null);

  protected readonly codigo = computed(() => {
    const v = this.juego()?.version();
    if (!v) return null;
    const [antes, despues] = v.codigo.split('track ' + v.llave);
    return { antes: antes + 'track ', llave: v.llave, despues: despues! };
  });
  /** What is written grows with the drawing, up to a point. */
  protected readonly agranda = computed(() =>
    Math.min(1.55, Math.max(1, this.juego()?.medidas().escala ?? 1)),
  );
  protected conTeclado = false;
  /** Whoever plays with the keyboard goes to the other side with their hand on the same thing. */
  private llevarElFoco(dorso: boolean): void {
    // A button that is taken off the page does not say that it lost the focus.
    this.foco.set(null);
    this.enLugar = null;
    // The moon is moved from both sides: it keeps the focus.
    if (!this.conTeclado || document.activeElement?.classList.contains('luna')) return;
    const lugar = this.juego()?.lugarElegido ?? 0,
      raiz = this.lienzo().nativeElement.parentElement!;
    afterNextRender(
      () =>
        (dorso
          ? raiz.querySelector<HTMLElement>('.soga')
          : raiz.querySelectorAll<HTMLElement>('.lugar')[lugar]
        )?.focus(),
      { injector: this.injector },
    );
  }
  private readonly injector = inject(Injector);
  protected a(cosa: string): string {
    return ('a ' + cosa).replace(/^a el /, 'al ');
  }
  protected readonly hora = computed(() => {
    const j = this.juego();
    return !j ? '' : j.oscuro() ? 'de noche' : j.porciento() > 50 ? 'amaneció' : 'de día';
  });

  constructor() {
    let antes = false;
    effect(() => {
      const ahora = this.juego()?.dorso() ?? false;
      if (ahora !== antes) untracked(() => this.llevarElFoco(ahora));
      antes = ahora;
    });
    // The packet or the hole that had the focus may not be there any more: it goes to the last one that there is.
    effect(() => {
      this.juego()?.lugares();
      if (this.enLugar === null) return;
      afterNextRender(
        () => {
          if (!this.conTeclado || this.enLugar === null) return;
          if (document.activeElement !== document.body) return;
          const hay =
            this.lienzo().nativeElement.parentElement!.querySelectorAll<HTMLElement>('.lugar');
          hay[Math.min(this.enLugar, hay.length - 1)]?.focus();
        },
        { injector: this.injector },
      );
    });
    afterNextRender(async () => {
      const motor = await Motor.crear(),
        lienzo = this.lienzo().nativeElement,
        anotar = crearAnotador(
          this.esLaPared
            ? this.esPlano
              ? 'dibujos'
              : 'dibujos en la isla'
            : this.esPlano
              ? 'huerto'
              : 'isla que gira',
        ),
        Cual = this.esLaPared
          ? this.esPlano
            ? Pared
            : ParedEnIsla
          : this.esPlano
            ? Huerto
            : HuertoEnIsla,
        j = new Cual(motor, lienzo, anotar);
      j.empezar();
      this.juego.set(j);
      if (location.search.includes('probar')) (window as unknown as { juego: unknown }).juego = j;
    });
  }

  protected tocar(i: number, { que, ref = i }: Lugar): void {
    const j = this.juego();
    if (!j) return;
    if (que === 'puesto') j.darVuelta(true, ref);
    else if (j instanceof Huerto) {
      if (que === 'sobre') j.darSobre(ref);
      else j.resembrar(ref);
    }
  }
  protected teclaDeLaTierra(e: KeyboardEvent): void {
    const pasos: Record<string, readonly [number, number]> = {
        ArrowRight: [1, 0],
        ArrowLeft: [-1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      },
      d = pasos[e.key];
    if (!d) return;
    this.isla()?.moverLaMira(...d);
    e.preventDefault();
  }
  protected alaTierra(e: FocusEvent): void {
    if (!(e.target as HTMLElement).matches(':focus-visible')) return;
    this.enLaTierra.set(true);
    this.isla()?.apuntarLaTierra(true);
  }
  protected dejarLaTierra(): void {
    this.enLaTierra.set(false);
    this.isla()?.apuntarLaTierra(false);
  }
  protected readonly enLaTierra = signal(false);

  protected tecla(e: KeyboardEvent, i: number, { que, ref = i }: Lugar): void {
    const j = this.juego();
    if (e.key === 'ArrowUp' && que === 'puesto' && j instanceof Huerto) j.tironDeTecla(ref);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const botones = Array.from(
        (e.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLElement>('.lugar'),
      );
      botones[i + (e.key === 'ArrowRight' ? 1 : -1)]?.focus();
    } else return;
    e.preventDefault();
  }

  protected teclaDeLaLuna(e: KeyboardEvent): void {
    const pasos: Record<string, number> = {
        ArrowRight: 0.035,
        ArrowUp: 0.035,
        ArrowLeft: -0.035,
        ArrowDown: -0.035,
        PageUp: 0.15,
        PageDown: -0.15,
        Home: -2,
        End: 2,
      },
      d = pasos[e.key];
    if (d === undefined) return;
    this.juego()?.empujarLuna(d);
    e.preventDefault();
  }

  protected teclaDeLaSoga(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') this.juego()?.apuntar(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') this.juego()?.apuntar(-1);
    else return;
    this.dicho.set(this.juego()?.apuntada() ?? '');
    e.preventDefault();
  }
  protected readonly dicho = signal('');

  /** Which of the places has the focus. */
  private enLugar: number | null = null;
  protected alFoco(e: FocusEvent, i: number): void {
    this.enLugar = i;
    this.foco.set((e.target as HTMLElement).matches(':focus-visible') ? i : null);
  }
  /** Losing the focus is not enough: a button also loses it when it is taken off the page. */
  protected otroFoco(e: Event): void {
    if (!(e.target as HTMLElement).classList.contains('lugar')) this.enLugar = null;
  }
}
