import { Soga } from './soga';

describe('the rope', () => {
  it('rests when its end was moved and is still again', () => {
    const s = new Soga(),
      a = { x: 0, y: 0 },
      b = { x: 90, y: -40 };
    s.colocar(a, { x: 90, y: 0 }, 110);
    for (let i = 0; i < 1200; i++) s.avanzar(1 / 60, a, b, 120);
    expect(s.quieta).toBe(true);
  });
});
