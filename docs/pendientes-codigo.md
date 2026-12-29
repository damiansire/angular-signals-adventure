# Pendientes del código

Mejoras de código, rendimiento y tooling que faltan hacer. Los de la historia están en
[historia/pendientes](./historia/pendientes.md).

Los ids (C1, C2…) sirven para nombrarlos en una sesión ("hagamos C3"). Cuando uno se cierra, se
marca y queda en una línea con la fecha y el commit.

Salieron el 2026-12-21 de contrastar el repo con cuatro artículos: [Code guidelines][guia],
[the Why-Files][porque], [Dumb and dumber][dumb] y [Performance][perf]. Las medidas son de ese día,
sobre el build de producción con cambios de otra sesión todavía sin commitear.

## Para hacer, en orden

- [x] **C1. El lint falla con warnings.** Cerrado el 2026-12-23 (`27d799a2`).
- [x] **C2. Las naves se pausan fuera de pantalla.** Cerrado el 2026-12-23 (`0d77557c`): de unas 640
      escrituras por segundo a 0 con las naves fuera de vista, en la hoja y en la práctica.
- [x] **C3. GSAP sale del bundle inicial.** Cerrado el 2026-12-23 (`3adf83dd`, `ab3b1b57`): de 776,5 a
      691,3 kB, y de 204 a 176 kB de descarga estimada.
- [x] **C4. El presupuesto del bundle inicial frena de verdad.** Cerrado el 2026-12-23 (`8519a30b`):
      aviso en 710 kB y error en 750 kB, con el total medido en 691,3 kB (679,8 en inglés). Desde el
      2026-12-29 hay uno por pantalla ([ADR 0049](./adr/0049-la-aventura-tambien-se-carga-diferida.md)).
- [x] **C5. Un solo lugar busca el atributo `_ngcontent`.** Cerrado el 2026-12-23 (`94cb4d66`):
      `atributoDeEncapsulacion`, en `estampado-tardio.ts`.

## Para investigar antes de decidir

- [x] **C6. La música decodificada no se libera.** Cerrado el 2026-12-29 (rama `perf/audio-memory`):
      quedan decodificados los tres últimos bucles y las voces de la página que se lee y la que sigue
      (una partida del capítulo 1 al fin deja 103 MB vivos, contra 277; los bucles solos, 72 contra 312).
      Falta medirlo en un teléfono.
- [ ] **C7. El planeta y la pausa del fondo.** `planeta.component.ts` corre su `rAF` sin parar y no
      consulta la pausa (`pausa-del-fondo.ts`). Decidir si tiene que respetarla.
  - Recomendación (2026-12-23): sí, pero junto con su botón, que ya está pedido en
    [planeta](./planeta.md). Sin botón ahí, quien pausó la colina encontraría el planeta quieto y sin
    forma de moverlo. Se frenan las dos cosas: el `rAF` y los loops de CSS (`initPausaDelFondo`).

## Cuando se toque ese código

No ameritan un cambio propio:

- [ ] **C8. El audio del prólogo, en su archivo.** `initPrologoAnomalia` tiene 2.096 líneas. Sacar
      `abrirAudio`, `soltarAudio`, `grabarElZumbido` y lo que usan a `sonido-del-prologo.ts`, sin
      cambiar el orden de los nodos, que los tests leen.
- [ ] **C9. El minijuego de los operadores, fuera de la vista.** El estado de `huecoActual` y
      `disparando` pasa de `integrada-vista.component.ts` a una fábrica como `crearRadio()`. No tiene
      spec propio: escribirlo primero.
- [ ] **C10. Los nombres de las naves, una sola vez.** "Capitán", "Nave A" y "Nave B" se repiten en
      `integrada-vista.component.ts`, `cart-example.component.ts`, `cinematica.component.ts`,
      `prologo-anomalia.ts` y `taller.component.ts`. Pueden vivir al lado de `LUZ_DE`.
- [ ] **C11. Llamadas que no se leen solas.** `cortina` y `cercaDelPuntero` (`aviso-auriculares.ts`)
      reciben 7 parámetros posicionales; `paso(ms, fn, true)` (`mascota-viva.component.ts`) y
      `leerManual(…, 0, null, alTapar)` no dicen qué es cada valor. Pasar a un objeto con nombres.

## De los capítulos 3 a 11

Salieron de la revisión general del 2026-12-22. Esperan a que Damian retome esos capítulos, porque
cambian lo que enseña una página o cómo se juega. Rutas desde `src/app/signals/`.

- [ ] **C12. 9/1 muestra un código que mide una sola vez.** En
      `level-9-after-render-effect/sub-levels/1-after-render-effect/`, la demo lee `this.text()` dentro de la
      fase `read` y el código que se muestra no. Corrido en Angular: sin esa línea, 1 corrida y el ancho
      queda en 7,1 px; con ella, 2 corridas y 165,9 px. Tampoco «se actualiza tras cada render».
      Cambio: sumar `this.text(); // re-mide al cambiar` al código y decir «El ancho en píxeles se mide
      del elemento ya renderizado cada vez que cambia el texto». Esfuerzo: chico.
- [ ] **C13. 7/6 borra lo que se escribe mientras transmite.** En `6-signal-submit`, los campos se
      pueden editar durante el envío. Reproducido en el navegador: enviar «hola» por alfa y, antes de
      que llegue, pasar a eco y escribir otro mensaje; llega «hola» y `reset()` borra el segundo.
      Cambio: `readonly(t, { when: ({ state }) => state.submitting() })` en el schema de
      `transmision`: una línea para los dos campos, y el template no cambia. Enlazar `[readonly]` en
      el `<input>` no compila, porque con `[formField]` lo maneja el campo (NG8022). Probado en
      Angular 22.3 el 2026-12-29: los dos campos quedan de solo lectura mientras viaja y vuelven al
      llegar. Esfuerzo: chico.
- [ ] **C14. 7/6 dice que `submit()` retiene lo no verificado.** Por defecto no lo hace:
      `ignoreValidators` vale `'pending'`, como enseña el desafío de la misma página. Leído en
      `@angular/forms` 22. Cambio: «`'none'` retiene lo no verificado». Esfuerzo: chico.
- [ ] **C15. 7/4 muestra un formulario sin su `required`.** En `4-signal-forms`, al código le falta
      `required(t.correo)`, que la demo tiene. `email()` acepta el vacío, así que con lo que se lee el
      formulario arrancaría válido, y en pantalla arranca en `false`. Cambio: sumar la línea.
      Esfuerzo: chico.
- [ ] **C16. El desafío del 11 cuenta 7 nodos que Angular 22 no revisa.** `zoneless-systems.ts` los
      da con solo `provideZoneChangeDetection()`, pero desde la 22 los componentes son `OnPush` por
      defecto. Medido con zone.js 0.16, 7 nodos y uno que lee: con Zone.js y el default, 1; con Zone.js
      y `Eager`, 7; sin Zone.js, 1 en los dos casos. `desafios-contra-angular.spec.ts` saltea esa
      posición, y es la única. Cambio: mostrar `changeDetection: ChangeDetectionStrategy.Eager` en el
      código, comparar también esa posición y sacar la excepción del README. Esfuerzo: medio.
- [ ] **C17. Cuatro detalles del código que se muestra.** Leídos contra los tipos de Angular 22.
      Esfuerzo: chico.
  - `1-input-output`: `output()` no es un signal, es un `OutputEmitterRef`. Decir «`input()` es un
    signal; `output()` avisa al padre».
  - `5-signal-rules`: le pasa un número a `includes`. Envolverlo en `String(…)`, como la demo.
  - `level-6-resource/sub-levels/3-http-resource`: `withFetch()` está deprecado en la 22. Sacarlo.
  - 7/5 y su desafío: `disabled(ruta, fn)` y `hidden(ruta, fn)` están deprecados; la forma de hoy es
    `{ when: fn }`, la que ya usa la demo. En `level-7-signal-io/`: `io-systems.ts:125` y `131`, y
    `sub-levels/5-signal-rules/signal-rules.component.ts:87` y `91`.
- [ ] **C18. Contraste de dos botones del capítulo 8.** Blanco sobre `bg-teal-600` da 3,74:1 (axe) en
      `1-view-child` y `3-view-children`. Cambio: `bg-teal-700 hover:bg-teal-800`. Esfuerzo: chico.
- [ ] **C19. La caja de variable, un `<button>` de verdad.** `components-atom/variable-box` es un
      `div` con `role="button"` y cuatro manejadores para imitar el teclado. Sólo la usa la página 3/1.
      Cambio: `<button type="button">` con su CSS, y el spec por click. Esfuerzo: chico.
- [ ] **C20. Las capturas creen que apagan el sonido.** `scripts/escenas.mjs` y
      `docs/preview/capturar.mjs` guardan `signals-sonido = 'no'`, y apagado es `'0'`. Con `'0'`
      `planeta-lluvia` cambia: aparece el cartel de la canción. En las escenas que entran por el menú no
      cambia nada, porque elegir la aventura prende el sonido: ahí habría que tocar antes
      `.aa__parlante`, y la radio dejaría de verse. Probado el 2026-12-29 con 28 escenas en escritorio.
      Cambio: decidir qué estado se quiere capturar. Esfuerzo: chico.

## Rendimiento, lo que quedó del 2026-12-29

Salieron de medir la app entera en Chromium, con CPU de hilo por cuadro y las dos versiones por turnos.

- [ ] **C21. El planeta se corta al cerrar la ventana en una pantalla muy ancha.** A 3396×1355, casi todos
      los cierres de la lluvia en `/music` pierden el planeta, o un pedazo, durante un cuadro. Ya pasaba
      antes de sacar el planeta del cuadro. Es el mismo problema que un zoom grande sobre SVG: Chromium
      no llega a pintar los mosaicos de la escala nueva. Esfuerzo: medio.
- [ ] **C22. La huida de las luces del lore no entra en 16,7 ms.** Diez segundos a 17,2 ms de hilo principal
      por cuadro en una PC. Son 125 luces con tres nodos cada una que cambian de forma en cada cuadro.
      Cambio: dibujarlas en un canvas, comparando que se vean igual. Esfuerzo: medio.
- [ ] **C23. Cada deploy hace bajar todo de nuevo.** GitHub Pages da diez minutos de caché y un ETag por
      fecha, no por contenido: un mp3 o un chunk que no cambió baja entero. La salida es un service
      worker mínimo que guarde sólo lo que lleva hash, nunca el HTML. Pide un ADR y una versión que se
      desregistre sola. Esfuerzo: medio.
- [ ] **C24. Las estrellas del inicio, por zonas.** Cada una titila con su propia capa. Agrupadas de a 4 o 5
      vecinas, el inicio baja de 5,35 a 4,64 ms por cuadro y de 139 a 82 capas a 3440 px. Cambia apenas lo
      que se ve: espera a Damian (rama `perf/inicio-stars`). Esfuerzo: hecho.
- [ ] **C25. Dos fundidos que nunca corren.** Angular renombra los `@keyframes` por archivo de estilos, así que
      una animación que nombra los de otro archivo no hace nada. La hoja de cada etapa
      (`manual-de-a-bordo.css:17`) tendría que entrar con un fundido de 0,3 s, y Angie
      (`viaje-guia.css:33`) aparecer en la esquina cuando la página se asienta. Cambia lo que se ve: espera
      a Damian (lo primero, en la rama `fix/fades-that-never-ran`). Esfuerzo: chico.
- [ ] **C26. El manual del prólogo sigue despierto por Angie y sus portadas.** Sus loops usan `rotate` y
      `translate` sueltos sobre SVG, que Chromium nunca pasa al compositor. Los de Angie ya están
      escritos con `transform` (rama `perf/angie-on-the-compositor`): medirlos con las naves ya en
      `master`. Esfuerzo: chico.
- [ ] **C27. Una página vacía si falta el archivo del inicio.** Si la versión publicada pide un archivo de la
      aventura que no está, la app recarga una vez y queda el fondo azul, sin texto ni botón; desde la
      música o el carrito se pierde además la pantalla que había. Con un deploy normal no pasa, porque el
      HTML nuevo pide archivos que existen. Visto sacando ese archivo de la app compilada, el 2026-12-29.
      Cambio: un aviso fijo con «Recargar» cuando no se pudo dibujar ninguna pantalla
      (`abrirEnLaVersionNueva`, en `src/app/app.config.ts`). Esfuerzo: chico.

## Revisado y descartado

Para no volver a discutirlo sin un motivo nuevo:

- **Autohospedar las fuentes en Pages** (2026-12-29). Google las da con un año de caché y Pages con diez
  minutos: en la segunda visita sería peor. Se reabre con C23.
- **Prerender con `@angular/ssr`** (2026-12-29). Mandaría 3.371 nodos en el HTML de una vista imperativa.
- **La ola dorada del llamado con opacidad** (2026-12-29). Medida: la colina no mejora, porque Angie ya
  tiene despierto el hilo principal.
- **Animaciones en pausa para mover las capas del vuelo** (2026-12-29). Medida en celular, empeora.

- **Renombrar las constantes en mayúsculas.** Son 136 archivos, y la guía de Google, a la que remite
  la de Angular, las pide así.
- **Quitar Tailwind.** Es un cambio de stack (CONTRIBUTING).
- **Stores por funcionalidad en lugar de inputs.** Casi no hay datos que pasen de componente en
  componente, y ya hay servicios acotados donde hacen falta. Se reabre si un segundo componente
  necesita leer y escribir la partida. Un store en los `providers` de una ruta no se destruye al
  salir, salvo con `withAutoCleanupInjectors()`.
- **Límites de líneas o de parámetros en el lint.** Marcan dibujos y datos que están bien.
- **Medir LCP o fps en CI.** El mismo build dio un LCP de 3,4 a 5,3 s: fallaría al azar.

[guia]: https://samples.selias.dev/blog/code-guidish
[porque]: https://samples.selias.dev/blog/code-guidish-why
[dumb]: https://samples.selias.dev/blog/dumb-and-dumber
[perf]: https://samples.selias.dev/blog/performance
