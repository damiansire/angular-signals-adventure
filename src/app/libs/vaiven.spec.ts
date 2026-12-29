import { gsap } from 'gsap';
import { COMO_GSAP, envolver, esperasDeParpadeo, parpadeo, titilar, vaiven } from './vaiven';

describe('vaiven', () => {
  let svg: SVGSVGElement;
  let g: SVGGElement;

  beforeEach(() => {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.append(g);
    document.body.append(svg);
  });
  afterEach(() => svg.remove());

  const matriz = (): DOMMatrix => new DOMMatrix(getComputedStyle(g).transform);
  function en(a: Animation, ms: number): DOMMatrix {
    a.pause();
    a.currentTime = ms;
    return matriz();
  }

  it.each(Object.entries(COMO_GSAP))('the curve of %s is the one of GSAP', (nombre, easing) => {
    const a = g.animate({ transform: ['none', 'translateX(1000px)'] }, { duration: 1000, easing });
    const deGsap = gsap.parseEase(nombre);
    for (let t = 0; t < 1000; t += 25) {
      expect(Math.abs(en(a, t).e / 1000 - deGsap(t / 1000)), `${t} ms`).toBeLessThan(0.0005);
    }
  });

  it('goes and comes back in the time of each way, without end', () => {
    const a = vaiven(g, 'translateY(-10px)', 1000);
    expect([0, 500, 1000, 1500, 2000, 3000].map((t) => Math.round(en(a, t).f * 100) / 100)).toEqual(
      [0, -5, -10, -5, 0, -10],
    );
  });

  it('twinkles between two opacities once its wait is over', () => {
    const a = titilar(g, 0.8, 0.2, 1000, 500);
    const opacidad = (t: number): number => {
      en(a, t);
      return Math.round(Number(getComputedStyle(g).opacity) * 100) / 100;
    };
    expect([0, 500, 1000, 1500, 2500].map(opacidad)).toEqual([1, 0.8, 0.5, 0.2, 0.8]);
  });

  it('blinks after each wait, and starts over', () => {
    const a = parpadeo(g, [1000, 300]);
    const cierra = (t: number): number => Math.round(en(a, t).d * 100) / 100;
    expect([0, 1000, 1060, 1120, 1420, 1480, 1540].map(cierra)).toEqual([
      1, 1, 0.08, 1, 1, 0.08, 1,
    ]);
    expect(cierra(1540 + 1060), 'the next time around').toBe(0.08);
  });

  it('takes the waits of any seed: their shares never go past the end', () => {
    for (let semilla = 0; semilla < 200; semilla++) {
      const esperas = esperasDeParpadeo(semilla);
      expect(Math.min(...esperas)).toBeGreaterThanOrEqual(1600);
      expect(Math.max(...esperas)).toBeLessThanOrEqual(5000);
      expect(() => parpadeo(g, esperas).cancel()).not.toThrow();
    }
  });

  it('wraps what a group has without moving it from its place', () => {
    const uno = g.appendChild(document.createElementNS(g.namespaceURI!, 'path'));
    const dos = g.appendChild(document.createElementNS(g.namespaceURI!, 'circle'));
    const dentro = envolver(g);
    expect([...g.children]).toEqual([dentro]);
    expect([...dentro.children]).toEqual([uno, dos]);
  });
});
