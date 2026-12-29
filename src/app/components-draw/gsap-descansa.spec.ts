import { gsap } from 'gsap';
import './gsap-descansa';

const espera = (ms: number): Promise<void> => new Promise((listo) => setTimeout(listo, ms));

describe('gsap-descansa', () => {
  // The clock is of the whole page, and does not sleep with what other specs left in it.
  beforeEach(() => gsap.globalTimeline.getChildren().forEach((t) => t.kill()));

  const dormido = (): Promise<void> =>
    vi.waitFor(
      async () => {
        const antes = gsap.ticker.frame;
        await espera(250);
        expect(gsap.ticker.frame).toBe(antes);
      },
      { timeout: 6000 },
    );

  it('asks for few frames after the last tween, and wakes up for the next', async () => {
    const algo = { x: 0 };
    await gsap.to(algo, { x: 1, duration: 0.05 });
    await dormido();

    const antes = gsap.ticker.frame;
    await gsap.to(algo, { x: 2, duration: 0.05 });
    expect(algo.x).toBe(2);
    await dormido();
    expect(gsap.ticker.frame - antes).toBeLessThan(40);
  });

  it('does not sleep while something waits for its turn', async () => {
    let llego = false;
    gsap.delayedCall(0.8, () => (llego = true));
    await vi.waitFor(() => expect(llego).toBe(true), 3000);
  });
});
