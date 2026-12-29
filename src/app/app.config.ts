import { Location } from '@angular/common';
import {
  ApplicationConfig,
  DOCUMENT,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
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
 * A chunk of a version that is no longer published reloads the page (`libs/version-nueva`). Every
 * error ends here: the ones the app catches and, through `provideBrowserGlobalErrorListeners`, the
 * ones that reach the window, like a promise nobody waits for (`void this.viajar()`).
 */
class ErrorConVersionNueva extends ErrorHandler {
  private readonly ventana = inject(DOCUMENT).defaultView;

  override handleError(error: unknown): void {
    // A measurement left for the next frame, not a failure: the browser reports it only to the window.
    if (error instanceof Error && error.message.includes('ResizeObserver loop')) return;
    if (!this.ventana || !recargarSiEsOtraVersion(error, this.ventana)) super.handleError(error);
  }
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
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withNavigationErrorHandler(abrirEnLaVersionNueva)),
    provideAppInitializer(contarVisitas),
    { provide: ErrorHandler, useClass: ErrorConVersionNueva },
  ],
};
