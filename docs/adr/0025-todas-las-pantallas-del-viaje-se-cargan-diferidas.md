# 0025. Todas las pantallas del viaje se cargan diferidas, y la siguiente se pide antes

## Contexto

`signalsRoutesTree` importaba de forma estática los componentes de los capítulos 3 a 11 (21
pantallas) y solo difería los capítulos 1 y 2 y tres pantallas pesadas. El viaje muestra una página
por vez, pero el bundle inicial las pagaba todas para dibujar la colina: 814 kB contra un
presupuesto de 740 kB, con el warning de `ng build` encendido en cada corrida.

La vista no distinguía las dos formas: `paginasDeEtapa` ya envuelve un `component` en una promesa,
así que toda página se monta por el mismo camino (`montarDiferido`).

## Decisión

1. **Todos los sub-niveles del árbol usan `loadComponent`.** El árbol queda sin imports estáticos de
   pantallas.
2. **Con una página a la vista se pide la siguiente** (`montarPagina`): pasar de página no espera a
   la red. Se pide una sola, la que sigue, y un pedido que falla no rompe nada.
3. **Con la última página a la vista se pide todo lo que hay hasta la siguiente que se lee**
   (2026-12-29): el árbol de Signal Space después del manual, la base y el taller si se abren, la
   cinemática (datos, reproductor y escena) y la hoja con su tripulación y la mano. Un lugar del viaje
   también se pide entero al llegar, así la hoja baja mientras se mira su cinemática. Qué se pide lo
   dicen `paradasDe` y `paradasTrasLaHoja` (`viaje.ts`); va de a una cosa por vez, para que la primera
   tenga la red entera.
   - Se pide con `import()` y no con `prefetch` en los `@defer`: un `prefetch` no trae los datos ni
     la escena, y si falla sin `@error` Angular lo informa en el acto, que acá recarga la página
     (`libs/version-nueva`) en medio de la lectura.
   - Un pedido por adelantado que falla no se nota en el momento. Chromium y Firefox lo vuelven a pedir
     al llegar la escena. WebKit (Safari) no, si lo que falló es un archivo que ese módulo importa: el
     módulo queda roto y, al abrir la escena, la página se recarga en el inicio con la partida guardada.
     Ya pasaba con la página siguiente (punto 2), y ahora alcanza también a la escena que se estaba
     pidiendo. El primer pedido que falla corta la lista, así no llega a las que vienen después. Sin
     conexión desde el principio no pasa: falla el módulo entero, y ese sí se vuelve a pedir.
   - Con una partida para retomar, lo que abre «Continuar» se pide detrás del aviso, cuando ya se
     dibujó y la página está quieta: antes competiría con la primera pantalla.

## Consecuencias

- El bundle inicial baja de 814,6 kB a 714,8 kB (de 214 kB a 193 kB transferidos) y entra en el
  presupuesto: el warning se fue.
- Cada pantalla es un chunk. Sin red, una página que no se bajó no se monta: es el mismo caso que ya
  tenían los capítulos 1 y 2, y lo informa el `ErrorHandler`.
- El spec del árbol carga de verdad las 33 pantallas: una ruta de import mal escrita falla en CI,
  no en la página.
