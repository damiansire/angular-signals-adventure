import { gsap } from 'gsap';
import { NaveDelManual } from './nave-del-manual';

describe('NaveDelManual', () => {
  let svg: SVGSVGElement;
  let lugar: SVGGElement;
  let nave: NaveDelManual;

  beforeEach(() => {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lugar = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
    document.body.append(svg);
  });
  afterEach(() => {
    nave.apagar();
    svg.remove();
  });
  const vida = (): Animation[] => svg.getAnimations({ subtree: true });

  it('floats, sways, sputters and blinks without GSAP having anything to wait for', () => {
    // GSAP's clock is of the whole page: other specs may have left something on it.
    const deOtros = new Set(gsap.globalTimeline.getChildren());
    nave = new NaveDelManual(lugar);
    expect(vida()).toHaveLength(5);
    const espera = gsap.globalTimeline
      .getChildren()
      .filter((t) => !deOtros.has(t) && t.totalDuration() > 1);
    expect(espera.length).toBe(0);

    nave.apagar();
    expect(vida()).toEqual([]);
  });

  it('its flame sputters from the mouth of the engine: that end does not move', () => {
    nave = new NaveDelManual(lugar);
    const llama = vida().find((a) => a.effect?.getComputedTiming().duration === 160)!;
    const g = (llama.effect as KeyframeEffect).target as SVGGElement;
    const orillas = (ms: number): readonly [boca: number, punta: number] => {
      llama.pause();
      llama.currentTime = ms;
      const { left, right } = g.getBoundingClientRect();
      return [right, left];
    };
    for (const a of vida()) if (a !== llama) a.cancel();
    const [boca, punta] = orillas(0);
    const [bocaCorta, puntaCorta] = orillas(160);
    expect(bocaCorta).toBeCloseTo(boca, 1);
    expect(puntaCorta - punta).toBeCloseTo((boca - punta) * 0.28, 0);
  });

  it('without movement it is still', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    nave = new NaveDelManual(lugar);
    expect(vida()).toEqual([]);
  });
});
