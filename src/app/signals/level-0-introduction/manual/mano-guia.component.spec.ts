import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ManoGuiaComponent, type Punta } from './mano-guia.component';

const PUNTA: Punta = { x: 40, y: 30, giro: 0 };

describe('ManoGuiaComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  /** The hand, once it came in and shows where to tap. */
  async function amagando() {
    const fixture = TestBed.createComponent(ManoGuiaComponent);
    const host: HTMLElement = document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('punta', PUNTA);
    fixture.detectChanges();
    const guante = host.querySelector('.mano__guante')!;
    const onda = host.querySelector('.mano__onda')!;
    await vi.waitFor(() => expect(host.getAnimations({ subtree: true })).toHaveLength(2), 10000);
    return { fixture, host, guante, onda };
  }
  const forma = (e: Element) => {
    const { transform, opacity } = getComputedStyle(e);
    const m = new DOMMatrix(transform);
    return { escala: +m.a.toFixed(2), baja: +m.f.toFixed(1), opacidad: +(+opacity).toFixed(2) };
  };
  const espera = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

  /** The real tap, and what was seen in its frame: read there, no slow machine can miss it. */
  async function tocarDeVerdad(mano: ManoGuiaComponent, guante: Element, onda: Element) {
    const vistas: ReturnType<typeof forma>[] = [];
    await mano.tocar({ ...PUNTA, x: 90 }, () => {
      vistas.push(forma(guante));
      // The wave starts right after this, still in the same frame.
      queueMicrotask(() => vistas.push(forma(onda)));
    });
    const [apretado, ola] = vistas;
    return { apretado, ola };
  }

  it('shows where to tap without writing anything, and the page can rest', async () => {
    const { fixture, host, guante, onda } = await amagando();
    let escrituras = 0;
    const contador = new MutationObserver((r) => (escrituras += r.length));
    contador.observe(host, { attributes: true, subtree: true });
    await espera(500);
    contador.disconnect();
    expect(escrituras).toBe(0);

    const en = (ms: number) => {
      for (const a of host.getAnimations({ subtree: true })) {
        a.pause();
        a.currentTime = ms;
      }
      return [forma(guante), forma(onda)];
    };
    const suelto = { escala: 1, baja: 0, opacidad: 1 };
    expect(en(0)).toEqual([suelto, { escala: 0.2, baja: 0, opacidad: 0 }]);
    expect(en(120)).toEqual([
      { escala: 0.88, baja: 4, opacidad: 1 },
      { escala: 0.2, baja: 0, opacidad: 0.9 },
    ]);
    expect(en(620)).toEqual([suelto, { escala: 1.6, baja: 0, opacidad: 0 }]);
    fixture.destroy();
  });

  it('the real tap is seen pressing: the pretend one does not cover it', async () => {
    const { fixture, guante, onda } = await amagando();
    const { apretado, ola } = await tocarDeVerdad(fixture.componentInstance, guante, onda);
    expect(apretado).toEqual({ escala: 0.86, baja: 5, opacidad: 1 });
    expect(ola.opacidad).toBeGreaterThan(0.5);
    expect(forma(guante)).toEqual({ escala: 1, baja: 0, opacidad: 1 });
    fixture.destroy();
  });

  it('is seen pressing also when the target moved in the middle of a pretend tap', async () => {
    const { fixture, host, guante, onda } = await amagando();
    const primeras = host.getAnimations({ subtree: true });
    for (const a of primeras) a.currentTime = 0;
    fixture.componentRef.setInput('punta', { ...PUNTA, x: 70 });
    fixture.detectChanges();
    const sinFin = () =>
      host
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().iterations === Infinity);
    await vi.waitFor(() => {
      expect(sinFin()).toHaveLength(2);
      expect(sinFin()).not.toContain(primeras[0]);
    }, 10000);

    // As if the first pretend tap still had its whole rest ahead: what it covers does not depend on
    // how long the trip took.
    for (const a of primeras) if (a.playState !== 'idle') a.currentTime = 700;
    const { apretado, ola } = await tocarDeVerdad(fixture.componentInstance, guante, onda);
    expect(apretado).toEqual({ escala: 0.86, baja: 5, opacidad: 1 });
    expect(ola.opacidad).toBeGreaterThan(0.5);

    const vivas = host.getAnimations({ subtree: true });
    fixture.destroy();
    expect([...primeras, ...vivas].map((a) => a.playState)).toEqual(
      [...primeras, ...vivas].map(() => 'idle'),
    );
  });

  it('with nothing left to point at, it does not go on tapping', async () => {
    const { fixture, host } = await amagando();
    fixture.componentRef.setInput('punta', null);
    fixture.detectChanges();
    await vi.waitFor(() => expect(host.getAnimations({ subtree: true })).toEqual([]), 10000);
    fixture.destroy();
  });
});
