import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    // Diferida: es otra página y se abre desde la hoja de una etapa. Eager sumaba ~20 kB al bundle
    // inicial, que se pasaba de su presupuesto (`budgets` en angular.json).
    path: 'practica/carrito',
    loadComponent: () =>
      import('./practice/cart/cart-example.component').then((m) => m.CartExampleComponent),
    title: $localize`Carrito reactivo · Angular Signals`,
  },
  {
    path: 'cine/:capitulo',
    loadComponent: () =>
      import('./integrada-vista/cinematicas/cine-preview.component').then(
        (m) => m.CinePreviewComponent,
      ),
    title: $localize`Sala de proyección · Angular Signals`,
  },
  {
    path: 'vuelo/:capitulo',
    loadComponent: () =>
      import('./integrada-vista/vuelo/vuelo-preview.component').then(
        (m) => m.VueloPreviewComponent,
      ),
    title: $localize`Pista de vuelo · Angular Signals`,
  },
  {
    // Angie's life on her little planet, to leave on with music. The first screen goes to it (ADR 0040).
    path: 'music',
    loadComponent: () =>
      import('./integrada-vista/planeta/planeta.component').then((m) => m.PlanetaComponent),
    title: "Angie's Planet · Angular Signals",
  },
  // Its first address: bookmarks and the `?desde=` / `?llueve` links keep working (the query stays).
  { path: 'planeta', redirectTo: 'music' },
  // The shareable link to the adventure: it has its own preview card (play.html, made at deploy)
  // and opens the same start, where a tap is still needed to let the page sound.
  { path: 'play', redirectTo: '' },
  // The whole adventure IS the root `/`: it is the way in. Lazy all the same, so that who opens the music
  // or the cart does not download it: its HTML asks for it along with main (PRIMERA_PANTALLA in
  // scripts/paginas-compartibles.mjs), so here it costs no extra trip.
  {
    path: '',
    loadComponent: () =>
      import('./integrada-vista/integrada-vista.component').then((m) => m.IntegradaVistaComponent),
    // The router keeps the last title it set: without this one, coming back from the music or the
    // cart left theirs in the tab. The same as the `<title>` of index.html, which is the first paint.
    title: $localize`Angular Signals: introducción interactiva`,
  },
  // Cualquier URL desconocida (incluidos bookmarks viejos como /signals/level/..., /lab o /poc)
  // rebota a la raíz.
  { path: '**', redirectTo: '' },
];
