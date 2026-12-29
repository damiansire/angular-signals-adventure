import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { gsap } from 'gsap';
import { motorDeMuelles } from '../../libs/muelle';
import { LugarDeLaTripulacionComponent } from './lugar-de-la-tripulacion.component';
import { TripulacionComponent } from './tripulacion.component';

const espera = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

/** What the place holds for a frame: the crew mounted and not drawn yet, 150 px high. */
@Component({
  imports: [LugarDeLaTripulacionComponent],
  template: `<app-lugar-de-la-tripulacion>
    <div style="height: 150px"></div>
  </app-lugar-de-la-tripulacion>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class SinDibujarComponent {}

describe('TripulacionComponent', () => {
  let hoja: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    hoja = document.body.appendChild(document.createElement('div'));
    hoja.style.cssText = 'width: 600px; height: 300px; overflow: auto;';
  });
  afterEach(() => hoja.remove());

  function montar(antes?: (tripulacion: TripulacionComponent) => void) {
    const fixture = TestBed.createComponent(TripulacionComponent);
    fixture.componentRef.setInput('capitulo', 1);
    const cielo: HTMLElement = fixture.nativeElement;
    const pagina = document.createElement('div');
    pagina.style.height = '2000px';
    hoja.append(cielo, pagina);
    antes?.(fixture.componentInstance);
    fixture.detectChanges();
    return { fixture, cielo };
  }

  /** The ships as drawn, back to front: Nave A, Nave B and the captain. */
  const naves = (cielo: HTMLElement): SVGGElement[] =>
    [...cielo.querySelectorAll<SVGGElement>('svg > g')].slice(-3);

  /** What is running: five loops per ship (floats, sways, flame, two eyelids) and the object's. */
  const vida = (cielo: HTMLElement): number => cielo.getAnimations({ subtree: true }).length;
  const TODA = 16;
  /** The object comes in its own chunk, and with the machine busy it takes its time. */
  const conVida = (cielo: HTMLElement, cuanta: number, cuando?: string): Promise<void> =>
    vi.waitFor(() => expect(vida(cielo), cuando).toBe(cuanta), 10000);

  it('floats without waking the page: it writes nothing, and GSAP has nothing to wait for', async () => {
    // Both clocks are of the whole page: other specs may have left something running on them.
    const deOtros = new Set(gsap.globalTimeline.getChildren());
    const { fixture, cielo } = montar();
    await conVida(cielo, TODA);

    let cuadros = 0;
    const soltar = motorDeMuelles().agregar(() => ++cuadros < 5);
    motorDeMuelles().despertar();
    let escritas = 0;
    const contador = new MutationObserver((r) => (escritas += r.length));
    contador.observe(cielo, { attributes: true, subtree: true });
    await vi.waitFor(() => expect(cuadros, 'the clock of the springs ran').toBe(5), 10000);
    contador.disconnect();
    soltar();
    expect(escritas).toBe(0);
    expect(gsap.globalTimeline.getChildren().filter((t) => !deOtros.has(t)).length).toBe(0);
    fixture.destroy();
  });

  it('scrolled out of view the ships rest, and they breathe again on coming back', async () => {
    const { fixture, cielo } = montar();
    await conVida(cielo, TODA, 'in view');

    hoja.scrollTop = 1500;
    await conVida(cielo, 0, 'out of view');

    hoja.scrollTop = 0;
    await conVida(cielo, TODA, 'back in view');
    fixture.destroy();
    expect(vida(cielo), 'gone').toBe(0);
  });

  it('rests in its place while the life of the background is paused', async () => {
    const { fixture, cielo } = montar();
    await conVida(cielo, TODA);
    const pose = naves(cielo)[0].querySelector('[data-nave]')!;

    hoja.classList.add('fondo-en-pausa');
    await conVida(cielo, 0);
    expect(getComputedStyle(pose).transform).toBe('none');

    hoja.classList.remove('fondo-en-pausa');
    await conVida(cielo, TODA);
    fixture.destroy();
  });

  it('a push moves it, and once its springs settle it is drawn at rest', async () => {
    const { fixture, cielo } = montar();
    const casco = naves(cielo)[0].querySelector('[data-nave]')!;
    const empujadas = () => [...casco.querySelectorAll('g[transform^="rotate("]')].length;
    casco.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 40 }));
    await vi.waitFor(() => expect(empujadas()).toBe(1));
    await vi.waitFor(() => expect(empujadas()).toBe(0), 10000);
    fixture.destroy();
  });

  it('what it is asked before the ships are drawn, they do once they are', async () => {
    const { fixture, cielo } = montar((tripulacion) => {
      tripulacion.llegar();
      tripulacion.hablar('naveB');
    });
    const [, naveB] = naves(cielo);
    const vuelo = naveB.firstElementChild as SVGGElement;
    const antenas = naves(cielo).map((n) => n.querySelector<SVGGElement>('g[opacity="0"]')!);

    const lejos = vuelo.getBoundingClientRect().left;
    await espera(350);
    expect(antenas.map((a) => Number(getComputedStyle(a).opacity) > 0.1)).toEqual([
      false,
      true,
      false,
    ]);
    await espera(900);
    expect(vuelo.getBoundingClientRect().left - lejos, 'flew in from the left').toBeGreaterThan(
      100,
    );
    fixture.destroy();
  });

  it('its place has the height of the drawing at every width, also before it is drawn', () => {
    for (const ancho of [340, 399, 400, 700, 999, 1000, 1400]) {
      hoja.style.width = `${ancho}px`;
      // No scrollbar: it would take width from one and not from the other.
      hoja.style.overflow = 'hidden';
      const { fixture, cielo } = montar();
      const dibujada = cielo.getBoundingClientRect().height;
      fixture.destroy();

      const lugar = TestBed.createComponent(SinDibujarComponent);
      hoja.replaceChildren(lugar.nativeElement);
      lugar.detectChanges();
      const reservado = lugar.nativeElement.getBoundingClientRect().height;
      lugar.destroy();

      expect(reservado, `${ancho} px`).toBeGreaterThan(0);
      expect(reservado, `${ancho} px`).toBeCloseTo(dibujada, 0);
    }
  });
});
