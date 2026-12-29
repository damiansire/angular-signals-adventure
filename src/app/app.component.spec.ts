import { TestBed } from '@angular/core/testing';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { AppComponent } from './app.component';

@Component({
  selector: 'app-con-enlace',
  template: '<button type="button">go</button>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ConEnlaceComponent {}

@Component({
  selector: 'app-que-toma-el-foco',
  template: '<button type="button">mine</button>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class QueTomaElFocoComponent {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => host.querySelector('button')!.focus());
  }
}

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('el skip-link lleva el foco al contenido sin navegar', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    (el.querySelector('a.skip-link') as HTMLAnchorElement).dispatchEvent(click);

    // Sin cancelar, el navegador sigue el enlace: con `<base href>` eso es irse a la raíz.
    expect(click.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el.querySelector('#main-content'));
    el.remove();
  });

  describe('the focus when the screen changes', () => {
    async function abrir() {
      TestBed.resetTestingModule().configureTestingModule({
        imports: [AppComponent],
        providers: [
          provideZonelessChangeDetection(),
          provideRouter([
            { path: '', component: ConEnlaceComponent },
            { path: 'otra', component: ConEnlaceComponent, data: { otra: true } },
            { path: 'con-foco', component: QueTomaElFocoComponent },
          ]),
        ],
      });
      const router = TestBed.inject(Router);
      const fixture = TestBed.createComponent(AppComponent);
      (document.activeElement as HTMLElement | null)?.blur();
      const ir = async (url: string) => {
        await router.navigateByUrl(url);
        await fixture.whenStable();
      };
      await ir('/');
      return { ir, el: fixture.nativeElement as HTMLElement };
    }

    it('stays with the browser on the first one, and goes to the content on the next', async () => {
      const { ir, el } = await abrir();
      expect(document.activeElement).toBe(document.body);

      el.querySelector<HTMLElement>('app-con-enlace button')!.focus();
      await ir('/otra');

      expect(document.activeElement).toBe(el.querySelector('#main-content'));
    });

    it('stays where the new screen put it', async () => {
      const { ir, el } = await abrir();
      el.querySelector<HTMLElement>('app-con-enlace button')!.focus();
      await ir('/con-foco');

      expect(document.activeElement).toBe(el.querySelector('app-que-toma-el-foco button'));
    });
  });

  it('es una sola superficie: solo el router-outlet y el skip-link, sin sidebar', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('router-outlet')).toBeTruthy();
    expect(el.querySelector('app-sidebar-menu')).toBeFalsy();

    const skip = el.querySelector('a.skip-link') as HTMLAnchorElement;
    expect(skip).toBeTruthy();
    expect(skip.getAttribute('href')).toBe('#main-content');
    expect(el.querySelector('#main-content')).toBeTruthy();
  });
});
