# 0049. La aventura también se carga diferida, y cada HTML pide su primera pantalla

## Contexto

La ruta raíz importaba la vista de la aventura de forma estática, porque es la entrada. El costo lo
pagaban las demás: quien abría el enlace de la música o la práctica bajaba también el paisaje, los
guiones y las voces de una historia que no iba a ver. Eran 677 kB antes de ver nada.

Diferirla sola empeoraba la entrada: el navegador se entera de un archivo diferido cuando `main` ya
bajó y corrió, y la primera pantalla de la raíz son dos, la vista y el aviso.

## Decisión

1. **Todas las rutas usan `loadComponent`**, también la raíz. Lo cuida `app.routes.spec.ts`.
2. **El HTML de cada página que se comparte pide su primera pantalla junto con `main`**, con
   `modulepreload`. Lo escribe `scripts/paginas-compartibles.mjs` en el deploy, con los nombres que
   deja `ng build --stats-json`. Qué pantalla es la de cada página está en `PRIMERA_PANTALLA`. El
   `404.html`, que recibe las direcciones desconocidas, es una copia de la raíz y pide lo mismo.
3. **El presupuesto se mide por pantalla:** lo que bajan todos lo cuida `budgets` en `angular.json`, y
   lo que suma la primera pantalla de cada página, `TOPES_KB` en ese mismo script, que corre en el CI.
   No van en `angular.json` porque una pantalla son varios archivos compartidos: ahí un presupuesto
   cuenta uno solo, y con el nombre mal escrito no cuenta nada y pasa.

## Consecuencias

- Lo que bajan todos pasa de 677 a 342 kB (de 171 a 90 kB transferidos).
- Si `PRIMERA_PANTALLA` nombra un archivo que ya no existe, falla el CI, y si no el deploy, en vez de
  publicar una entrada más lenta.
- Con `npm start` no hay precarga: la primera carga se ve en un viaje más que en producción.
- Volver de la música a la aventura baja la vista en ese momento, si no se entró por ahí.
