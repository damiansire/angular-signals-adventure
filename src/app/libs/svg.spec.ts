import { el, fijar } from './svg';

describe('fijar', () => {
  const raiz = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  beforeEach(() => raiz.replaceChildren());

  it('writes only what changed since the last time', () => {
    const punto = el(raiz, 'circle');
    const escribir = vi.spyOn(punto, 'setAttribute');
    fijar(punto, { cx: 1, cy: 2 });
    fijar(punto, { cx: 1, cy: 3 });
    expect(escribir.mock.calls).toEqual([
      ['cx', '1'],
      ['cy', '2'],
      ['cy', '3'],
    ]);
  });

  it('takes out of the tree what reaches opacity 0, and brings it back', () => {
    const grupo = el(raiz, 'g', { opacity: 0 });
    fijar(grupo, { opacity: 0 });
    expect(grupo.style.display).toBe('none');
    fijar(grupo, { opacity: 0.01 });
    expect(grupo.style.display).toBe('');
    expect(grupo.getAttribute('opacity')).toBe('0.01');
    fijar(grupo, { opacity: 0 });
    expect(grupo.style.display).toBe('none');
  });

  it('leaves alone the `display` attribute, which the caller also uses', () => {
    const plano = el(raiz, 'g');
    fijar(plano, { opacity: 0, display: 'none' });
    fijar(plano, { opacity: 1, display: 'inline' });
    expect(plano.style.display).toBe('');
    expect(plano.getAttribute('display')).toBe('inline');
  });
});
