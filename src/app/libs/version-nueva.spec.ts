import { ɵRuntimeError } from '@angular/core';

import {
  ENTRE_RECARGAS_MS,
  esArchivoDeOtraVersion,
  puedeRecargar,
  recargarSiEsOtraVersion,
} from './version-nueva';

/** What the module touches of a window, with a connection that the test turns on and off. */
function ventanaFalsa(conRed: boolean) {
  const datos = new Map<string, string>();
  const red = { onLine: conRed };
  const recargas = { cuantas: 0, en: [] as string[] };
  const ventana = Object.assign(new EventTarget(), {
    navigator: red,
    location: {
      pathname: '/juego/',
      search: '',
      hash: '',
      reload: () => void recargas.cuantas++,
      assign: (url: string) => void recargas.en.push(url),
    },
    sessionStorage: {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
    },
  }) as unknown as Window;
  return { ventana, red, recargas };
}

const SIN_ARCHIVO = new TypeError('Failed to fetch dynamically imported module: /chunk-A.js');

describe('version-nueva', () => {
  it('reconoce el import que falta en cada navegador', () => {
    const url = 'https://damiansire.github.io/angular-signals-adventure/chunk-B0pXC6tJ.js';
    expect(
      esArchivoDeOtraVersion(new TypeError(`Failed to fetch dynamically imported module: ${url}`)),
    ).toBe(true);
    expect(
      esArchivoDeOtraVersion(new TypeError(`error loading dynamically imported module: ${url}`)),
    ).toBe(true);
    expect(esArchivoDeOtraVersion(new TypeError('Importing a module script failed.'))).toBe(true);
  });

  it('reconoce el @defer que no pudo cargar su archivo, aunque producción le saque el mensaje', () => {
    // What a production build throws: the code and nothing else (no `ngDevMode` text).
    expect(esArchivoDeOtraVersion(new ɵRuntimeError(-750 as never, ''))).toBe(true);
    expect(esArchivoDeOtraVersion(new ɵRuntimeError(-100 as never, ''))).toBe(false);
  });

  it('no confunde otros errores con una versión nueva', () => {
    expect(esArchivoDeOtraVersion(new Error('prologo-escena: falta la línea "x"'))).toBe(false);
    expect(esArchivoDeOtraVersion(new TypeError('Failed to fetch'))).toBe(false);
    expect(esArchivoDeOtraVersion(undefined)).toBe(false);
    expect(esArchivoDeOtraVersion({ message: 'Failed to fetch dynamically imported module' })).toBe(
      false,
    );
  });

  it('recarga una sola vez: si el archivo sigue sin llegar, es la red', () => {
    expect(puedeRecargar(1000, null)).toBe(true);
    expect(puedeRecargar(1000 + ENTRE_RECARGAS_MS - 1, 1000)).toBe(false);
    expect(puedeRecargar(1000 + ENTRE_RECARGAS_MS, 1000)).toBe(true);
  });

  it('con red, el archivo que falta recarga en el acto, y el segundo ya no', () => {
    const { ventana, recargas } = ventanaFalsa(true);
    expect(recargarSiEsOtraVersion(new Error('otra cosa'), ventana)).toBe(false);
    expect(recargas.cuantas).toBe(0);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(true);
    expect(recargas.cuantas).toBe(1);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(false);
    expect(recargas.cuantas).toBe(1);
  });

  it('opens the new version on the screen they were going to', () => {
    const { ventana, recargas } = ventanaFalsa(true);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/music')).toBe(true);
    expect(recargas).toEqual({ cuantas: 0, en: ['/juego/music'] });
    // The router throws the same error again: that one finds the page already leaving.
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(false);
    expect(recargas).toEqual({ cuantas: 0, en: ['/juego/music'] });
  });

  it('reloads if that screen is where they are, so that the cached page does not come back', () => {
    const { ventana, recargas } = ventanaFalsa(true);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/')).toBe(true);
    expect(recargas).toEqual({ cuantas: 1, en: [] });
  });

  it('sin red no recarga: espera a que vuelva, y ahí recarga una sola vez', () => {
    const { ventana, red, recargas } = ventanaFalsa(false);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(true);
    expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(true);
    expect(recargas.cuantas).toBe(0);

    red.onLine = true;
    ventana.dispatchEvent(new Event('online'));
    expect(recargas.cuantas).toBe(1);
    ventana.dispatchEvent(new Event('online'));
    expect(recargas.cuantas).toBe(1);
  });

  describe('without a connection, when it comes back', () => {
    const otroArchivo = new TypeError('Failed to fetch dynamically imported module: /chunk-B.js');

    it('opens the screen they were going to, though the router throws the error again', () => {
      const { ventana, recargas } = ventanaFalsa(false);
      expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/music')).toBe(true);
      expect(recargarSiEsOtraVersion(SIN_ARCHIVO, ventana)).toBe(true);

      ventana.dispatchEvent(new Event('online'));
      expect(recargas).toEqual({ cuantas: 0, en: ['/juego/music'] });
    });

    it('opens it also if the router changed the address between the two times', () => {
      const { ventana, recargas } = ventanaFalsa(false);
      ventana.location.search = '?nivel=2&sub-nivel=1';
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/practica/carrito');
      ventana.location.search = '';
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana);

      ventana.dispatchEvent(new Event('online'));
      expect(recargas).toEqual({ cuantas: 0, en: ['/juego/practica/carrito'] });
    });

    it('opens the last one they chose', () => {
      const { ventana, recargas } = ventanaFalsa(false);
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/music');
      recargarSiEsOtraVersion(otroArchivo, ventana, '/juego/practica/carrito');

      ventana.dispatchEvent(new Event('online'));
      expect(recargas).toEqual({ cuantas: 0, en: ['/juego/practica/carrito'] });
    });

    it('reloads where they are if they went on to another page after choosing', () => {
      const { ventana, recargas } = ventanaFalsa(false);
      ventana.location.search = '?nivel=2&sub-nivel=1';
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/practica/carrito');
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana);
      ventana.location.search = '?nivel=2&sub-nivel=2';

      ventana.dispatchEvent(new Event('online'));
      expect(recargas).toEqual({ cuantas: 1, en: [] });
    });

    it('reloads where they are if they went on and what is missing now is from there', () => {
      const { ventana, recargas } = ventanaFalsa(false);
      recargarSiEsOtraVersion(SIN_ARCHIVO, ventana, '/juego/music');
      recargarSiEsOtraVersion(otroArchivo, ventana);

      ventana.dispatchEvent(new Event('online'));
      expect(recargas).toEqual({ cuantas: 1, en: [] });
    });
  });
});
