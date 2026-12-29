import { describe, expect, it } from 'vitest';
import { Camara, tabla } from './camara';
import { lugarEnLaOrbita, orbitaPara, type Astro } from './cielo';
import { contorno, dentro, porDelante, redonda } from './suelo';

const VUELTAS = Array.from({ length: 25 }, (_, i) => (i / 24) * Math.PI * 2);

describe('the island, from any side', () => {
  it('finds the place of the ground that is under a point of the screen', () => {
    for (const giro of VUELTAS) {
      const cam = new Camara(giro, 1.7, { x: 20, y: -8, z: 8 }, { x: 180, y: 240 }),
        p = cam.en(57, 141, 5),
        m = cam.suelo(p, 5);
      expect(m.x).toBeCloseTo(57);
      expect(m.y).toBeCloseTo(141);
    }
  });

  it('never shows a sign backwards', () => {
    for (const giro of VUELTAS) expect(tabla(giro).a).toBeGreaterThanOrEqual(0);
  });

  it('has its rock on the near side, from one end to the other', () => {
    const puntos = contorno({ a: 171, atras: 84, frente: 250 });
    for (const giro of VUELTAS) {
      const cam = new Camara(giro, 1, { x: 0, y: 0, z: 0 }, { x: 0, y: 0 }),
        q = puntos.map((p) => cam.en(p.x, p.y)),
        medio = q.reduce((s, p) => s + p.y, 0) / q.length,
        columnas = porDelante(q),
        xs = q.map((p) => p.x);
      expect(columnas.length).toBeGreaterThan(12);
      expect(q[columnas[0]!]!.x).toBe(Math.min(...xs));
      expect(q[columnas.at(-1)!]!.x).toBe(Math.max(...xs));
      expect(q[columnas[Math.floor(columnas.length / 2)]!]!.y).toBeGreaterThan(medio);
    }
  });

  it('knows what is on it and what falls off', () => {
    const f = { a: 171, atras: 84, frente: 250 };
    expect(dentro(f, 0, 0)).toBe(true);
    expect(dentro(f, 150, 170)).toBe(true);
    expect(dentro(f, 0, 260)).toBe(false);
    expect(dentro(f, -180, 80)).toBe(false);
  });

  it('has nothing standing past the shore, also when it is round', () => {
    for (const forma of [redonda(100), { a: 171, atras: 84, frente: 250 }])
      for (const p of contorno(forma, 0)) {
        const yc = (forma.frente - forma.atras) / 2;
        expect(dentro(forma, p.x * 0.98, yc + (p.y - yc) * 0.98)).toBe(true);
        expect(dentro(forma, p.x * 1.02, yc + (p.y - yc) * 1.02)).toBe(false);
      }
  });
});

describe('the moon, round the island', () => {
  const arco = orbitaPara(360, 640),
    astro = (regreso: number): Astro => ({
      arco,
      luna: 0,
      cerca: { x: arco.cx - arco.medio, y: arco.base },
      asomo: 1,
      regreso,
      n: 0,
      agarrada: false,
    });

  it('goes back to where the night starts by the far side, without a jump', () => {
    const p = (v: number): { x: number; y: number } => lugarEnLaOrbita(astro(v));
    expect(p(0.0001).x).toBeCloseTo(arco.cx + arco.medio, 1);
    expect(p(0.9999).x).toBeCloseTo(p(0).x, 1);
    expect(p(0.9999).y).toBeCloseTo(p(0).y, 1);
    expect(p(0.5).y).toBeLessThan(arco.base - 50);
  });
});
