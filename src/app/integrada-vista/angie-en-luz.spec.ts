import { TestBed } from '@angular/core/testing';
import { MascotaVivaComponent } from '../components-draw/mascota-viva/mascota-viva.component';
import { angieEnLuz } from './angie-en-luz';
import { FASES_DE_LA_DISOLUCION, cuerpoQueSeDisuelve } from './haces-de-luz';

describe('angieEnLuz', () => {
  const PARTES = ['.mv__aristas', '.mv__cristal', '.mv__resplandor', '.mv__chispas-de-luz'];

  it('what only exists while she is light is in the tree only while it is seen', () => {
    const f = TestBed.createComponent(MascotaVivaComponent);
    f.detectChanges();
    const angie = f.nativeElement as HTMLElement;
    const puestas = (): string[] =>
      PARTES.filter((p) => getComputedStyle(angie.querySelector(p)!).display !== 'none');
    expect(puestas()).toEqual([]);

    const luz = angieEnLuz(angie, false);
    luz.pintar(cuerpoQueSeDisuelve(0), 0, 0);
    expect(puestas()).toEqual([]);
    const { disolucion, haces } = FASES_DE_LA_DISOLUCION;
    luz.pintar(cuerpoQueSeDisuelve(disolucion), disolucion, 0.5);
    expect(puestas()).toEqual(PARTES);
    // The glow is the last to go: the gem is no longer there, nor what is drawn inside it.
    luz.pintar(cuerpoQueSeDisuelve(haces), haces, 1);
    expect(puestas()).toEqual(PARTES.slice(2));

    luz.limpiar();
    expect(puestas()).toEqual([]);
  });
});
