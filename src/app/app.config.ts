import { Location } from '@angular/common';
import {
  ApplicationConfig,
  DOCUMENT,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  NavigationEnd,
  NavigationError,
  provideRouter,
  RedirectCommand,
  Router,
  withNavigationErrorHandler,
} from '@angular/router';
import { filter } from 'rxjs';

import { routes } from './app.routes';
import { esArchivoDeOtraVersion, recargarSiEsOtraVersion } from './libs/version-nueva';
import { rutaContable, urlDeConteo } from './libs/visitas';

/**
 * Una visita por ruta del router. La vista integrada mueve el capítulo con `replaceState`, por
 * fuera del router, así que recorrer los capítulos no suma vistas: la entrada a `/` cuenta una.
 */
function contarVisitas(): void {
  const doc = inject(DOCUMENT);
  let anterior: string | null = null;
  inject(Router)
    .events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
    .subscribe((e) => {
      const ruta = rutaContable(e.urlAfterRedirects);
      if (ruta === anterior) return;
      const pixel = urlDeConteo({
        host: doc.location.hostname,
        url: ruta,
        referente: anterior === null ? doc.referrer : '',
        automatizado: doc.defaultView?.navigator.webdriver ?? false,
      });
      anterior = ruta;
      if (pixel) new Image().src = pixel;
    });
}

/**
 * A chunk of a version that is no longer published reloads the page (`libs/version-nueva`). Outside
 * the router it can fail in two places: a promise nobody waits for (`void this.viajar()`) reaches the
 * window, and one the app catches reaches the `ErrorHandler`.
 */
class ErrorConVersionNueva extends ErrorHandler {
  override handleError(error: unknown): void {
    if (!recargarSiEsOtraVersion(error, window)) super.handleError(error);
  }
}

function recargarConVersionNueva(): void {
  const ventana = inject(DOCUMENT).defaultView;
  ventana?.addEventListener('unhandledrejection', (e) => {
    if (recargarSiEsOtraVersion(e.reason, ventana)) e.preventDefault();
  });
}

/**
 * The chunk of the next screen is gone: the new version opens on the screen they asked for. If it is
 * still missing there, nothing was ever drawn, and the start is better than a blank page.
 */
function abrirEnLaVersionNueva({ error, url }: NavigationError): RedirectCommand | undefined {
  const ventana = inject(DOCUMENT).defaultView;
  const router = inject(Router);
  const destino = inject(Location).prepareExternalUrl(url);
  if (!ventana || !esArchivoDeOtraVersion(error)) return undefined;
  if (recargarSiEsOtraVersion(error, ventana, destino)) return undefined;
  const yaEsElInicio = /^\/?($|[?#])/.test(url);
  if (router.lastSuccessfulNavigation() || yaEsElInicio) return undefined;
  // The router says nothing of an error that ends in a redirect.
  inject(ErrorHandler).handleError(error);
  return new RedirectCommand(router.parseUrl('/'), { replaceUrl: true });
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withNavigationErrorHandler(abrirEnLaVersionNueva)),
    provideAppInitializer(contarVisitas),
    provideAppInitializer(recargarConVersionNueva),
    { provide: ErrorHandler, useClass: ErrorConVersionNueva },
  ],
};
