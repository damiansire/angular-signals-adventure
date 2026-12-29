import { APP_BASE_HREF, Location } from '@angular/common';
import { DOCUMENT, ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, type Routes, ROUTES } from '@angular/router';

import { appConfig } from './app.config';

const SIN_ARCHIVO = new TypeError('Failed to fetch dynamically imported module: /chunk-A.js');

/** The document of the tests with a window whose location only takes note. */
function documentoFalso() {
  const visitas: string[] = [];
  const datos = new Map<string, string>();
  const ventana = Object.assign(new EventTarget(), {
    navigator: { onLine: true, webdriver: true },
    location: {
      pathname: '/juego/',
      search: '',
      hash: '',
      reload: () => void visitas.push('reload'),
      assign: (url: string) => void visitas.push(url),
    },
    sessionStorage: {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
    },
  });
  const doc = new Proxy(document, {
    get(real, clave) {
      if (clave === 'defaultView') return ventana;
      const valor: unknown = Reflect.get(real, clave, real);
      return typeof valor === 'function' ? valor.bind(real) : valor;
    },
  });
  return { doc, ventana, visitas };
}

describe('appConfig', () => {
  describe('a screen whose chunk is gone', () => {
    const sinArchivo = { loadComponent: () => Promise.reject(SIN_ARCHIVO) };

    /** The app with `rutas` before its own, whose wildcard would take them. */
    function conRutas(rutas: Routes) {
      const { doc, ventana, visitas } = documentoFalso();
      TestBed.configureTestingModule({
        providers: [
          { provide: ROUTES, multi: true, useValue: rutas },
          ...appConfig.providers,
          { provide: APP_BASE_HREF, useValue: '/juego/' },
          { provide: DOCUMENT, useValue: doc },
        ],
        rethrowApplicationErrors: false,
      });
      const avisos = vi
        .spyOn(TestBed.inject(ErrorHandler), 'handleError')
        .mockImplementation(() => undefined);
      return { router: TestBed.inject(Router), ventana, visitas, avisos };
    }

    it('opens in the new version, not the one they were leaving', async () => {
      const { router, visitas } = conRutas([{ path: 'elegida', ...sinArchivo }]);

      await expect(router.navigateByUrl('/elegida?desde=x')).rejects.toBe(SIN_ARCHIVO);

      expect(visitas).toEqual(['/juego/elegida?desde=x']);
    });

    it('without a connection, opens when it comes back', async () => {
      const { router, ventana, visitas } = conRutas([{ path: 'elegida', ...sinArchivo }]);
      ventana.navigator.onLine = false;
      await expect(router.navigateByUrl('/elegida')).rejects.toBe(SIN_ARCHIVO);
      expect(visitas).toEqual([]);

      ventana.dispatchEvent(new Event('online'));
      expect(visitas).toEqual(['/juego/elegida']);
    });

    describe('without a connection, from a stage, whose address the router does not know', () => {
      /** They choose the screen with the real bar: the router puts back its own address on failing. */
      async function elegirEnUnaEtapa() {
        const { router, ventana, visitas, avisos } = conRutas([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'elegida', ...sinArchivo },
        ]);
        avisos.mockRestore();
        const barra = TestBed.inject(Location);
        Object.defineProperty(ventana.location, 'pathname', {
          get: () => barra.prepareExternalUrl(barra.path()),
        });
        await router.navigateByUrl('/');
        barra.replaceState('/?nivel=2&sub-nivel=1');
        ventana.navigator.onLine = false;
        const reason: unknown = await router.navigateByUrl('/elegida').catch((e: unknown) => e);
        // Nobody waits for that promise in the app: its error reaches the window.
        const evento = new Event('unhandledrejection', { cancelable: true });
        ventana.dispatchEvent(Object.assign(evento, { reason }));
        expect(barra.path(), 'the router moved the bar').not.toContain('nivel');
        return { barra, ventana, visitas };
      }

      it('opens when it comes back', async () => {
        const { ventana, visitas } = await elegirEnUnaEtapa();
        ventana.dispatchEvent(new Event('online'));
        expect(visitas).toEqual(['/juego/elegida']);
      });

      it('does not open if they went on to the next page', async () => {
        const { barra, ventana, visitas } = await elegirEnUnaEtapa();
        barra.replaceState('/?nivel=2&sub-nivel=2');
        ventana.dispatchEvent(new Event('online'));
        expect(visitas).toEqual(['reload']);
      });
    });

    it('still missing after the reload, leaves them at the start and not on a blank page', async () => {
      const { router, visitas, avisos } = conRutas([
        { path: '', pathMatch: 'full', children: [] },
        { path: 'elegida', ...sinArchivo },
      ]);
      await expect(router.navigateByUrl('/elegida')).rejects.toBe(SIN_ARCHIVO);

      expect(await router.navigateByUrl('/elegida')).toBe(true);

      expect(router.url).toBe('/');
      expect(visitas, 'only one reload').toEqual(['/juego/elegida']);
      expect(avisos).toHaveBeenCalledExactlyOnceWith(SIN_ARCHIVO);
    });

    it('still missing, does not take them out of the screen they have', async () => {
      const { router } = conRutas([
        { path: 'esta', children: [] },
        { path: 'elegida', ...sinArchivo },
      ]);
      await router.navigateByUrl('/esta');
      await expect(router.navigateByUrl('/elegida')).rejects.toBe(SIN_ARCHIVO);
      await expect(router.navigateByUrl('/elegida')).rejects.toBe(SIN_ARCHIVO);

      expect(router.url).toBe('/esta');
    });

    it('does not go round in circles if what is missing is the start', async () => {
      const { router } = conRutas([{ path: '', pathMatch: 'full', ...sinArchivo }]);
      await expect(router.navigateByUrl('/')).rejects.toBe(SIN_ARCHIVO);
      await expect(router.navigateByUrl('/?nivel=2')).rejects.toBe(SIN_ARCHIVO);
    });
  });

  it.each([
    ['a promise nobody waits for', 'unhandledrejection', { reason: SIN_ARCHIVO }],
    ['an error outside of Angular', 'error', { error: SIN_ARCHIVO }],
  ])('reloads when the missing chunk reaches the window as %s', (_, tipo, datos) => {
    const { doc, ventana, visitas } = documentoFalso();
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: DOCUMENT, useValue: doc }],
      rethrowApplicationErrors: false,
    });
    TestBed.inject(Router);

    const evento = Object.assign(new Event(tipo, { cancelable: true }), datos);
    ventana.dispatchEvent(evento);

    expect(visitas).toEqual(['reload']);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('logs what reaches the window, except a measurement left for the next frame', () => {
    const { doc, ventana } = documentoFalso();
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: DOCUMENT, useValue: doc }],
      rethrowApplicationErrors: false,
    });
    TestBed.inject(Router);

    ventana.dispatchEvent(
      new ErrorEvent('error', {
        message: 'ResizeObserver loop completed with undelivered notifications.',
      }),
    );
    expect(consola).not.toHaveBeenCalled();

    const roto = new Error('a frame that broke');
    ventana.dispatchEvent(new ErrorEvent('error', { error: roto }));
    expect(consola).toHaveBeenCalledExactlyOnceWith('ERROR', roto);
  });
});
