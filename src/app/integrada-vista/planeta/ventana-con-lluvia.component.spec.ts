import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MascotaVivaComponent } from '../../components-draw/mascota-viva/mascota-viva.component';
import { hasta } from '../testing/cuadros';
import { VentanaConLluviaComponent } from './ventana-con-lluvia.component';

describe('VentanaConLluviaComponent', () => {
  it('sipping, Angie does not measure the hug that her cup hides', async () => {
    const mide = vi.spyOn(SVGGraphicsElement.prototype, 'getCTM');
    const f = TestBed.createComponent(VentanaConLluviaComponent);
    f.detectChanges();
    const mascota = f.debugElement.query(By.directive(MascotaVivaComponent));
    const { classList } = mascota.nativeElement as HTMLElement;
    (mascota.componentInstance as MascotaVivaComponent).expresar('silencio');
    // The hug is on its way: without a cup in front, that frame would have measured it.
    await hasta(() => classList.contains('mv--abraza'));
    expect(classList).toContain('mv--abraza');
    expect(mide).not.toHaveBeenCalled();
  });
});
