// Angular renames the @keyframes of each stylesheet of a component: an animation that names the ones of
// another never runs, and nothing says so. For everybody there are only the ones of src/styles.css. The
// ones of a component without encapsulation arrive with it: here they count for what is in the folders
// under its own, which is what it opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const leer = (ruta) => readFileSync(join(src, ruta), 'utf8');
const buscar = (patron) => globSync(patron, { cwd: src }).map((r) => r.replaceAll('\\', '/'));

/** What the shorthand can say besides the name. */
const NO_ES_UN_NOMBRE = new Set(
  `none auto infinite normal reverse alternate alternate-reverse forwards backwards both running paused
   linear ease ease-in ease-out ease-in-out step-start step-end inherit initial unset revert important`.split(
    /\s+/,
  ),
);

const sinComentarios = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const declarados = (css) => [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(([, nombre]) => nombre);

/** Without functions, inside out: `var(--x)` or `steps(4)` are not the name of an animation. */
function sinFunciones(valor) {
  const menos = valor.replace(/[\w-]*\([^()]*\)/g, '');
  return menos === valor ? valor : sinFunciones(menos);
}

/** The names of the animations of a stylesheet that are neither its own nor in `tambien`. */
function perdidas(css, tambien = []) {
  const alcanza = new Set([...declarados(css), ...tambien]);
  return [...css.matchAll(/(?<![\w-])animation(?:-name)?\s*:\s*([^;}]+)/g)]
    .flatMap(([, valor]) => sinFunciones(valor).match(/(?<![\w.-])[a-z_][\w-]*/gi) ?? [])
    .filter((nombre) => !NO_ES_UN_NOMBRE.has(nombre) && !alcanza.has(nombre));
}

/** A component with its stylesheets: the files it names and the ones written in it. */
function componente(ruta) {
  const codigo = leer(ruta);
  const carpeta = posix.dirname(ruta);
  const archivos = [...codigo.matchAll(/\bstyleUrls?:\s*(\[[^\]]*\]|'[^']*')/g)]
    .flatMap(([, valor]) => [...valor.matchAll(/'([^']+)'/g)])
    .map(([, url]) => leer(posix.join(carpeta, url)));
  const escritas = [...codigo.matchAll(/\bstyles:\s*`([^`]*)`/g)].map(([, css]) => css);
  const cuantas = codigo.match(/\bstyles:/g)?.length ?? 0;
  assert.equal(escritas.length, cuantas, `${ruta}: its styles are written in a way not read here`);
  return {
    ruta,
    carpeta,
    abierto: codigo.includes('ViewEncapsulation.None'),
    hojas: [...archivos, ...escritas].map(sinComentarios),
  };
}

test('every animation finds its keyframes', () => {
  const componentes = buscar('app/**/*.component.ts').map(componente);
  const globales = sinComentarios(leer('styles.css'));
  assert.ok(
    componentes.some(({ abierto, hojas }) => abierto && hojas.length),
    'it read the styles',
  );

  const lista = componentes.flatMap(({ ruta, carpeta, abierto, hojas }) => {
    const deArriba = componentes
      .filter((otro) => otro.abierto && carpeta.startsWith(`${otro.carpeta}/`))
      .flatMap((otro) => otro.hojas);
    const tambien = [globales, ...deArriba, ...(abierto ? hojas : [])].flatMap(declarados);
    return hojas.flatMap((css) => perdidas(css, tambien)).map((nombre) => `${ruta}: ${nombre}`);
  });
  assert.deepEqual([...lista, ...perdidas(globales)], []);
});

test('it finds the names that never run, and nothing else', () => {
  assert.deepEqual(perdidas('a { animation: llega 1s both; }'), ['llega']);
  assert.deepEqual(perdidas('a { animation-name: llega; } @keyframes lega {}'), ['llega']);
  assert.deepEqual(perdidas('a { animation: llega 1s; } @keyframes llega {}'), []);
  assert.deepEqual(perdidas('a { animation: brilla 2s, x 0.3s; }', ['brilla']), ['x']);
  assert.deepEqual(
    perdidas(
      'a { animation: brilla calc(var(--llega) * 1s) cubic-bezier(0.2, 1, 0.3, 1) -0.5s infinite; }',
      ['brilla'],
    ),
    [],
  );
});
