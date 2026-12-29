import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';

import { motorDeMuelles } from '../../libs/muelle';
import { MascotaVivaComponent } from './mascota-viva.component';

describe('MascotaVivaComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MascotaVivaComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  function montar() {
    const fixture = TestBed.createComponent(MascotaVivaComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('es un dibujo en línea con sus partes separadas: cada una se mueve por su cuenta', () => {
    const raiz: HTMLElement = montar().nativeElement;
    expect(raiz.querySelectorAll('svg g').length).toBeGreaterThanOrEqual(10);
  });

  it('dos mascotas no comparten degradados: los ids se repetirían en el documento', () => {
    const ids = (raiz: HTMLElement) => [...raiz.querySelectorAll('svg [id]')].map((el) => el.id);
    const a = ids(montar().nativeElement);
    const b = ids(montar().nativeElement);
    expect(a.length).toBeGreaterThan(0);
    expect(a.filter((id) => b.includes(id))).toEqual([]);
  });

  it('neutral es la sonrisa chica, parada o sentada, con o sin vida propia: la pose no cambia la cara', () => {
    const fixture = montar();
    const raiz: HTMLElement = fixture.nativeElement;
    const se = (parte: string): string => getComputedStyle(raiz.querySelector(parte)!).display;
    const cara = (): string[] => [se('.mv__boca-neutral'), se('.mv__sonrisa'), se('.mv__rubor')];
    const parada = cara();
    fixture.componentInstance.sentarse(true);
    fixture.componentRef.setInput('vidaPropia', true);
    fixture.detectChanges();
    expect(raiz.classList).toContain('mv--pensativa');
    expect(cara()).toEqual(parada);
    expect(parada[0]).not.toBe('none');
    expect(parada[1]).toBe('none');
  });

  it('la escena le pone cara por encima de la de la línea, y un rato por encima de las dos', () => {
    vi.useFakeTimers();
    try {
      const fixture = montar();
      const raiz: HTMLElement = fixture.nativeElement;
      const mascota = fixture.componentInstance;
      fixture.componentRef.setInput('expresion', 'guia');
      fixture.detectChanges();
      expect(raiz.dataset['expresion']).toBe('guia');
      mascota.expresar('silencio');
      fixture.detectChanges();
      expect(raiz.dataset['expresion']).toBe('silencio');
      mascota.expresarUnRato('nostalgia', 500);
      fixture.detectChanges();
      expect(raiz.dataset['expresion']).toBe('nostalgia');
      vi.advanceTimersByTime(600);
      fixture.detectChanges();
      expect(raiz.dataset['expresion']).toBe('silencio');
      mascota.expresar(null);
      fixture.detectChanges();
      expect(raiz.dataset['expresion']).toBe('guia');
    } finally {
      vi.useRealTimers();
    }
  });

  it('guía abre la sonrisa y tapa la chica', () => {
    const fixture = montar();
    fixture.componentInstance.expresar('guia');
    fixture.detectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    const se = (parte: string): string => getComputedStyle(raiz.querySelector(parte)!).display;
    expect(se('.mv__sonrisa')).not.toBe('none');
    expect(se('.mv__boca-neutral')).toBe('none');
  });

  it('la lamparita se queda donde la escena dice, aunque cambie de cara; si no, la decide la cara', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const fixture = montar();
    const raiz: HTMLElement = fixture.nativeElement;
    const mascota = fixture.componentInstance;
    const abraza = (): boolean => raiz.classList.contains('mv--abraza');
    mascota.expresar('silencio');
    expect(abraza()).toBe(true);
    mascota.expresar('neutral');
    expect(abraza()).toBe(false);
    mascota.guardarLaIdea('pecho');
    for (const cara of ['neutral', 'guia', 'nostalgia', 'silencio'] as const) {
      mascota.expresar(cara);
      expect(abraza(), cara).toBe(true);
    }
    mascota.guardarLaIdea('arriba');
    expect(abraza()).toBe(false);
    vi.restoreAllMocks();
  });

  it('with her arms behind a cup the hug is not measured, and it is drawn once they are seen again', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const mide = vi.spyOn(SVGGraphicsElement.prototype, 'getCTM');
    const fixture = montar();
    const brazo = (): string | null =>
      fixture.nativeElement.querySelector('.mv__abrazo-brazo').getAttribute('d');
    fixture.componentRef.setInput('brazosTapados', true);
    fixture.detectChanges();
    fixture.componentInstance.expresar('silencio');
    expect(mide).not.toHaveBeenCalled();
    expect(brazo()).toBeNull();
    fixture.componentRef.setInput('brazosTapados', false);
    fixture.detectChanges();
    expect(brazo()).toMatch(/^M/);
  });

  it('alive, nothing in her drawing moves by a lone rotate, scale or translate', () => {
    // On an SVG element Chromium keeps those off the compositor, and each one costs every frame.
    const fixture = montar();
    const raiz: HTMLElement = fixture.nativeElement;
    fixture.componentInstance.sentarse(true);
    for (const derecha of [false, true]) {
      fixture.componentRef.setInput('vidaPropia', true);
      fixture.componentRef.setInput('lamparitaALaDerecha', derecha);
      fixture.detectChanges();
      const bucles = raiz
        .getAnimations({ subtree: true })
        .filter((a): a is CSSAnimation => a instanceof CSSAnimation)
        .map((a) => ({
          nombre: a.animationName.replace(/^.*(?=mv-)/, ''),
          mueve: (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)),
        }));
      const nombres = bucles.map((b) => b.nombre);
      expect(nombres).toContain('mv-balancea');
      expect(nombres).toContain('mv-colgada');
      expect(nombres).toContain(derecha ? 'mv-cuelga-en-alto' : 'mv-cuelga');
      const sueltas = bucles.filter((b) =>
        ['rotate', 'scale', 'translate'].some((p) => b.mueve.includes(p)),
      );
      expect(sueltas).toEqual([]);
    }
  });

  it('con la lamparita a la derecha, la de la izquierda no se ve y la otra es el mismo dibujo', () => {
    const fixture = montar();
    const raiz: HTMLElement = fixture.nativeElement;
    expect(raiz.querySelector('use[href$="lampara"]')).toBeNull();
    fixture.componentRef.setInput('lamparitaALaDerecha', true);
    fixture.detectChanges();
    const copia = raiz.querySelector('use[href$="lampara"]')!;
    expect(raiz.querySelector(copia.getAttribute('href')!)).not.toBeNull();
    expect(getComputedStyle(raiz.querySelector('.mv__lamparita')!).display).toBe('none');
  });

  /** Every place written on her drawing while `mientras` runs. */
  async function escribe(raiz: HTMLElement, mientras: () => Promise<void>) {
    const escrito: MutationRecord[] = [];
    const mira = new MutationObserver((l) => escrito.push(...l));
    mira.observe(raiz, { subtree: true, attributeFilter: ['transform'], attributeOldValue: true });
    await mientras();
    escrito.push(...mira.takeRecords());
    mira.disconnect();
    return escrito;
  }
  const cuadros = async (n: number): Promise<void> => {
    for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
  };

  it('still, she is not written again while another one moves', async () => {
    const quieta: HTMLElement = montar().nativeElement;
    const otra = montar();
    const escrito = await escribe(quieta, async () => {
      const suyo = await escribe(otra.nativeElement, async () => {
        otra.componentInstance.saltar();
        await cuadros(6);
      });
      expect(suyo.length).toBeGreaterThan(0);
    });
    expect(escrito).toEqual([]);
  });

  it('moving, only the parts that change place are written', async () => {
    const fixture = montar();
    const raiz: HTMLElement = fixture.nativeElement;
    const escrito = await escribe(raiz, async () => {
      fixture.componentInstance.saltar();
      await cuadros(6);
    });
    expect(escrito.length).toBeGreaterThan(0);
    // Read from the last one back, each one leaves the place that the next one found.
    const queda = new Map<Node, string | null>();
    for (const { target, oldValue } of escrito.reverse()) {
      const despues = queda.get(target) ?? (target as Element).getAttribute('transform');
      expect(oldValue).not.toBe(despues);
      queda.set(target, oldValue);
    }
  });

  it('what is left of a move and cannot be seen does not keep her clock awake', async () => {
    const mascota = montar().componentInstance;
    const motor = motorDeMuelles();
    await vi.waitFor(() => expect(motor.despierto()).toBe(false), 5000);
    const { foco, giro } = mascota['m'];
    foco.x = 0.04;
    giro.x = 0.01;
    motor.despertar();
    await cuadros(2);
    expect(motor.despierto()).toBe(false);
    expect([foco.x, giro.x]).toEqual([0, 0]);
  }, 10_000);

  it('saludar y saltar se pueden pedir apenas montada', () => {
    const mascota = montar().componentInstance;
    expect(() => {
      mascota.saludar();
      mascota.saltar(1);
    }).not.toThrow();
  });
});
