import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  archivosDe,
  conMetadatos,
  conPrecarga,
  htmlDe,
  PAGINAS,
  PAGINAS_EN,
  PRIMERA_PANTALLA,
  revisarElPeso,
  rutasConocidas,
  SITIO,
} from './paginas-compartibles.mjs';

const raiz = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const musica = conMetadatos(raiz, PAGINAS.music);
const valor = (html, atributo, nombre) =>
  html.match(new RegExp(`<meta ${atributo}="${nombre}" content="([^"]*)"`))?.[1];

test('the /music card points at its own address and image', () => {
  assert.equal(valor(musica, 'property', 'og:url'), PAGINAS.music.url);
  assert.equal(valor(musica, 'property', 'og:image'), PAGINAS.music.imagen);
  assert.equal(valor(musica, 'name', 'twitter:image'), PAGINAS.music.imagen);
  assert.match(musica, new RegExp(`<link rel="canonical" href="${PAGINAS.music.url}" />`));
  assert.match(musica, /<html lang="en"/);
});

test('no tag of the root card is left behind', () => {
  assert.doesNotMatch(musica, /tarjeta-inicio\.jpg|qué hacemos hoy|lang="es"/);
});

test('/play is the adventure, in Spanish, with the hill card', () => {
  const jugar = conMetadatos(raiz, PAGINAS.play);
  assert.equal(valor(jugar, 'property', 'og:url'), `${SITIO}play`);
  assert.equal(valor(jugar, 'property', 'og:image'), `${SITIO}tarjeta-social.jpg`);
  assert.match(jugar, /<html lang="es"/);
  assert.doesNotMatch(jugar, /tarjeta-inicio\.jpg|qué hacemos hoy/);
});

test('quotes in a text do not break the tag', () => {
  assert.equal(
    valor(musica, 'property', 'og:title'),
    "Angie's Planet · music to code to · Angular Signals",
  );
  const conComillas = conMetadatos(raiz, { ...PAGINAS.music, description: 'a "b"' });
  assert.equal(valor(conComillas, 'name', 'description'), 'a &quot;b&quot;');
});

test('a missing tag fails instead of shipping a half card', () => {
  assert.throws(() =>
    conMetadatos(raiz.replace(/<meta\s+property="og:image"/, '<x'), PAGINAS.music),
  );
});

test('every image of a card is in public/', () => {
  for (const { imagen } of [...Object.values(PAGINAS), ...Object.values(PAGINAS_EN)]) {
    const archivo = imagen.split('/').pop();
    assert.ok(existsSync(new URL(`../public/${archivo}`, import.meta.url)), archivo);
  }
});

test('the English pages live under en/, in English', () => {
  for (const [ruta, pagina] of Object.entries(PAGINAS_EN)) {
    const html = conMetadatos(raiz, pagina);
    // /planeta is the old address of /music, and points at it.
    const propia = { index: '', planeta: 'music' }[ruta] ?? ruta;
    assert.equal(valor(html, 'property', 'og:url'), `${SITIO}en/${propia}`);
    assert.match(html, /<html lang="en"/);
    assert.doesNotMatch(html, /og:locale" content="es/);
    assert.equal(
      valor(html, 'property', 'og:site_name'),
      'Angular Signals: an interactive introduction',
    );
  }
});

test('each page names the site in its own language', () => {
  assert.equal(
    valor(conMetadatos(raiz, PAGINAS.play), 'property', 'og:site_name'),
    'Angular Signals: introducción interactiva',
  );
  assert.equal(
    valor(musica, 'property', 'og:site_name'),
    'Angular Signals: an interactive introduction',
  );
});

const estatico = (path) => ({ path, kind: 'import-statement' });
const STATS = {
  outputs: {
    'main.js': {
      entryPoint: 'src/main.ts',
      imports: [estatico('comun.js'), { path: 'pantalla.js', kind: 'dynamic-import' }],
    },
    'comun.js': { imports: [] },
    'pantalla.js': {
      entryPoint: 'src/pantalla.ts',
      imports: [
        estatico('comun.js'),
        estatico('angie.js'),
        { path: 'sonido.js', kind: 'dynamic-import' },
      ],
    },
    'angie.js': { imports: [estatico('gema.js'), estatico('pantalla.js')] },
    'gema.js': { imports: [] },
    'sonido.js': { imports: [] },
  },
};

test('the first screen brings what it imports, but not what main has or what it asks for later', () => {
  assert.deepEqual(archivosDe(STATS, ['src/pantalla.ts']), ['pantalla.js', 'angie.js', 'gema.js']);
});

test('a first screen that is not in the build fails instead of shipping without it', () => {
  assert.throws(() => archivosDe(STATS, ['src/pantalla.ts', 'src/otra.ts']), /src\/otra\.ts/);
});

const precargadas = (html) =>
  [...html.matchAll(/<link rel="modulepreload" href="([^"]*)" \/>/g)].map((m) => m[1]);

test('the preloads go inside the head', () => {
  const [cabeza] = conPrecarga(raiz, ['a.js', 'b.js']).split('</head>');
  assert.deepEqual(precargadas(cabeza), ['a.js', 'b.js']);
});

test('only the root and the pages with a card preload, each one its own', () => {
  const html = htmlDe(raiz, PAGINAS, ['practica/carrito', 'cine/1'], (ruta) => [`${ruta}.js`]);
  assert.deepEqual(precargadas(html.index), ['index.js']);
  assert.deepEqual(precargadas(html.music), ['music.js']);
  assert.deepEqual(precargadas(html['practica/carrito']), []);
  assert.equal(html['cine/1'], raiz);
});

test('the English copies have the English card, not the Spanish one of the build', () => {
  const html = htmlDe(raiz, PAGINAS_EN, ['practica/carrito'], () => []);
  assert.match(html['practica/carrito'], /<html lang="en"/);
  assert.equal(valor(html['practica/carrito'], 'property', 'og:url'), `${SITIO}en/`);
});

test('a second run over the same build leaves it as the first one', () => {
  const escribir = (indice) => htmlDe(indice, PAGINAS_EN, ['cine/1'], (ruta) => [`${ruta}.js`]);
  const primera = escribir(raiz);
  assert.deepEqual(escribir(primera.index), primera);
});

test('two sources that share a file ask for it once', () => {
  assert.deepEqual(archivosDe(STATS, ['src/pantalla.ts', 'src/pantalla.ts']), [
    'pantalla.js',
    'angie.js',
    'gema.js',
  ]);
});

test('a first screen that grows past its limit fails, and so does one without a limit', () => {
  for (const ruta of Object.keys(PRIMERA_PANTALLA)) {
    assert.doesNotThrow(() => revisarElPeso(ruta, 1), ruta);
    assert.throws(() => revisarElPeso(ruta, 1_000_000), /kB/, ruta);
  }
  assert.throws(() => revisarElPeso('otra', 1), /otra/);
});

test('every page with a card says what its first screen is, and the files exist', () => {
  for (const ruta of ['index', ...Object.keys(PAGINAS), ...Object.keys(PAGINAS_EN)]) {
    assert.ok(PRIMERA_PANTALLA[ruta]?.length, ruta);
    for (const fuente of PRIMERA_PANTALLA[ruta]) {
      assert.ok(existsSync(new URL(`../${fuente}`, import.meta.url)), fuente);
    }
  }
});

test('every address of the router has its own page, so no deep link goes through 404.html', async () => {
  const rutas = await rutasConocidas();
  const app = readFileSync(new URL('../src/app/app.routes.ts', import.meta.url), 'utf8');
  for (const [, ruta] of app.matchAll(/path: '([^']*)'/g)) {
    if (ruta === '' || ruta === '**' || ruta in PAGINAS) continue;
    const fija = ruta.split('/:')[0];
    assert.ok(
      rutas.some((r) => r === ruta || (ruta.includes('/:') && r.startsWith(`${fija}/`))),
      ruta,
    );
  }
  assert.ok(rutas.includes('cine/1'));
});
