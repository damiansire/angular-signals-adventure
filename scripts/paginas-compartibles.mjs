// Writes a real index.html for each address that gets shared besides the root, with its own preview
// card. On GitHub Pages a deep link like /music is served by 404.html with a 404 status, and link
// previews (WhatsApp, Facebook, LinkedIn, Slack, X) are not built for a 404 page. Crawlers do not
// run the app either, so the card has to be in the HTML that the server sends.
//
// The English build lives in en/ (docs/version-en-ingles.md): it gets the same pages, with its own
// texts, and its index.html gets the English card of the root.
//
// Every other address the router answers gets a plain copy of index.html (`rutasConocidas`), so that
// no deep link costs a detour through 404.html.
//
// The pages with a card, and the root, also ask for the code of their first screen along with main
// (`conPrecarga`): it is lazy, and without this the browser only hears of it once main has run. The
// names of the files come from the browser-stats.json that `ng build --stats-json` leaves.
//
//   node scripts/paginas-compartibles.mjs [build folder]   (writes music.html, planeta.html, play.html
//                                                            and the known routes, and the same in en/)
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITIO = 'https://damiansire.github.io/angular-signals-adventure/';

const MUSICA = {
  lang: 'en',
  title: "Angie's Planet · music to code to · Angular Signals",
  description:
    'Music to code to: Angie strolls around her little planet, tends her rose and her garden, eats, naps and listens to music while you work. Free, in the browser.',
  url: `${SITIO}music`,
  imagen: `${SITIO}tarjeta-musica.jpg`,
  alt: 'Angie, a pink gem in a Santa hat, holds a mug of hot chocolate at her round window, wreathed for Christmas with a red bow, a little tree behind her and snow falling outside.',
  locale: 'en_US',
};

// The link to the adventure: the root offers it next to the music, this one is only the journey.
const JUGAR = {
  lang: 'es',
  title: 'Las aventuras de Angie por el SignalVerso · Angular Signals',
  description:
    'Una introducción interactiva a los Signals de Angular: Angie te espera en la colina y te enseña las reglas de su mundo. signal, computed, effect, linkedSignal y resource, cada uno en una pantalla que tocas y responde. Gratis, en el navegador.',
  url: `${SITIO}play`,
  imagen: `${SITIO}tarjeta-social.jpg`,
  alt: 'Las aventuras de Angie por el SignalVerso: Angie, una gema rosa, feliz y con una capa violeta al viento, levanta su lamparita encendida sentada en una piedra en la cima de una colina verde, con el sol al costado.',
  locale: 'es_LA',
};

// /planeta is the old address of /music, and its links are still around: it gets the same card,
// pointing at the new address.
export const PAGINAS = { music: MUSICA, planeta: MUSICA, play: JUGAR };

// The English site, in en/. Its cards are illustrations Damian chose on 2026-12-21, with the title in
// English (sources in docs/tarjeta-social/): the root and /play share the adventure's, and /music has
// its own.
const SITIO_EN = `${SITIO}en/`;
const ILUSTRACION_EN =
  "Angie's Adventures Through the SignalVerse: Angie, a pink gem with a backpack, runs happily across green hills holding up a lit bulb, under a pastel sky with signal waves, a radio tower and a floating island.";
const INICIO_EN = {
  lang: 'en',
  title: 'Angular Signals with Angie: an adventure to learn and music to code to',
  description:
    'Angie shows you her planet and asks what we are doing today: an interactive adventure to learn Angular Signals (signal, computed, effect, linkedSignal and resource) or music to code to while she strolls around. Free, in the browser.',
  url: SITIO_EN,
  imagen: `${SITIO}tarjeta-en.jpg`,
  alt: ILUSTRACION_EN,
  locale: 'en_US',
};
const MUSICA_EN = {
  ...MUSICA,
  url: `${SITIO_EN}music`,
  imagen: `${SITIO}tarjeta-musica-en.jpg`,
  alt: "Angie's Adventures, SignalVerse, Music Edition: Angie, a pink gem in a Santa hat and big headphones, sits smiling with her eyes closed on a snowy rock with a mug of hot chocolate, among music notes, string lights, snowy pines, a vinyl record and a guitar.",
};
const JUGAR_EN = {
  lang: 'en',
  title: "Angie's adventures through the SignalVerse · Angular Signals",
  description:
    'An interactive introduction to Angular Signals: Angie waits for you on the hill and teaches you the rules of her world. signal, computed, effect, linkedSignal and resource, each one on a screen that answers when you touch it. Free, in the browser.',
  url: `${SITIO_EN}play`,
  imagen: `${SITIO}tarjeta-en.jpg`,
  alt: ILUSTRACION_EN,
  locale: 'en_US',
};
/** `index` is the English root itself: its index.html is rewritten in place. */
export const PAGINAS_EN = {
  index: INICIO_EN,
  music: MUSICA_EN,
  planeta: MUSICA_EN,
  play: JUGAR_EN,
};

// The site name shows under every link preview (Slack prints it as the source), so it follows the
// language of the page instead of staying as written in src/index.html.
const NOMBRE_DEL_SITIO = {
  es: 'Angular Signals: introducción interactiva',
  en: 'Angular Signals: an interactive introduction',
};

const escapar = (texto) =>
  texto.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** The root index.html with the card of `pagina`. Throws if a tag it replaces is missing. */
export function conMetadatos(html, pagina) {
  const reemplazos = [
    [/<html lang="[^"]*"/, `<html lang="${pagina.lang}"`],
    [/<title>[^<]*<\/title>/, `<title>${escapar(pagina.title)}</title>`],
    ...[
      ['name', 'description', pagina.description],
      ['property', 'og:site_name', NOMBRE_DEL_SITIO[pagina.lang]],
      ['property', 'og:title', pagina.title],
      ['property', 'og:description', pagina.description],
      ['property', 'og:url', pagina.url],
      ['property', 'og:image', pagina.imagen],
      ['property', 'og:image:alt', pagina.alt],
      ['property', 'og:locale', pagina.locale],
      ['name', 'twitter:title', pagina.title],
      ['name', 'twitter:description', pagina.description],
      ['name', 'twitter:image', pagina.imagen],
      ['name', 'twitter:image:alt', pagina.alt],
    ].map(([atributo, nombre, valor]) => [
      new RegExp(`<meta\\s+${atributo}="${nombre}"\\s+content="[^"]*"\\s*/?>`),
      `<meta ${atributo}="${nombre}" content="${escapar(valor)}" />`,
    ]),
    [/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${pagina.url}" />`],
  ];
  return reemplazos.reduce((resultado, [patron, nuevo]) => {
    if (!patron.test(resultado)) throw new Error(`index.html has no ${patron}`);
    return resultado.replace(patron, nuevo);
  }, html);
}

/**
 * The other addresses the router answers (`app.routes.ts`), each with its own index.html copy: a deep
 * link gets a 200 and opens with no detour through 404.html, in either language. Only an unknown
 * address is left to 404.html. A route with a parameter lists its values here.
 */
export async function rutasConocidas() {
  await import('@angular/localize/init');
  const { build } = await import('esbuild');
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const salida = join(tmpdir(), 'paginas-compartibles', 'cinematicas.mjs');
  await build({
    entryPoints: [join(raiz, 'src/app/integrada-vista/cinematicas/cinematicas-datos.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: salida,
    logLevel: 'error',
  });
  const { CINEMATICAS } = await import(`${pathToFileURL(salida).href}?t=${Date.now()}`);
  return [
    'practica/carrito',
    'vuelo/2',
    'vuelo/3',
    'vuelo/4',
    ...CINEMATICAS.map((c) => `cine/${c.capitulo}`),
  ];
}

const AVENTURA = [
  'src/app/integrada-vista/integrada-vista.component.ts',
  'src/app/integrada-vista/aviso-auriculares/aviso-auriculares.component.ts',
];
const PLANETA = ['src/app/integrada-vista/planeta/planeta.component.ts'];
/** The lazy files that draw the first screen of each page. The other addresses do not preload. */
export const PRIMERA_PANTALLA = {
  index: AVENTURA,
  play: AVENTURA,
  music: PLANETA,
  planeta: PLANETA,
};

/**
 * The files of the build that `fuentes` need and main does not bring: their own chunks and the ones
 * they import, however deep. Throws if no chunk comes from one, instead of publishing without it.
 */
export function archivosDe({ outputs }, fuentes) {
  const chunkDe = (entrada) => {
    const chunk = Object.keys(outputs).find((f) => outputs[f].entryPoint === entrada);
    if (!chunk) throw new Error(`no chunk of the build comes from ${entrada}`);
    return chunk;
  };
  const conSusImports = (chunk, vistos = new Set()) => {
    if (vistos.has(chunk) || !outputs[chunk]) return vistos;
    vistos.add(chunk);
    for (const { kind, path } of outputs[chunk].imports) {
      if (kind === 'import-statement') conSusImports(path, vistos);
    }
    return vistos;
  };
  const alArrancar = conSusImports(chunkDe('src/main.ts'));
  const pedidos = new Set(fuentes.flatMap((f) => [...conSusImports(chunkDe(f))]));
  return [...pedidos].filter((f) => !alArrancar.has(f));
}

const PRECARGA = /<!-- first screen -->.*?<!-- \/first screen -->/s;

/** The page, asking for `archivos` from its head. Marked, so that a second run can take them out. */
export function conPrecarga(html, archivos) {
  const links = archivos.map((f) => `<link rel="modulepreload" href="${f}" />`).join('');
  return html.replace(
    '</head>',
    () => `<!-- first screen -->${links}<!-- /first screen --></head>`,
  );
}

/**
 * Every HTML of one language, by address, from the index.html of its build: its root, the pages with
 * a card and a copy for each of `rutas`. `archivosDeLaPagina` says what each of the first two preloads.
 */
export function htmlDe(indice, paginas, rutas, archivosDeLaPagina) {
  const limpio = indice.replace(PRECARGA, '');
  // The index of the English build comes with the Spanish card: the copies need its own one too.
  const raiz = paginas.index ? conMetadatos(limpio, paginas.index) : limpio;
  const html = Object.fromEntries(rutas.map((ruta) => [ruta, raiz]));
  html.index = conPrecarga(raiz, archivosDeLaPagina('index'));
  for (const [ruta, pagina] of Object.entries(paginas)) {
    if (ruta === 'index') continue;
    html[ruta] = conPrecarga(conMetadatos(limpio, pagina), archivosDeLaPagina(ruta));
  }
  return html;
}

/**
 * What the first screen of each page may weigh over what every page downloads (`budgets` in
 * angular.json), in kB before compressing. Here and not there, because a screen is several files that
 * it shares with others, and a budget of Angular counts one, or nothing if its name is wrong.
 */
export const TOPES_KB = { index: 490, play: 490, music: 260, planeta: 260 };

/** Throws if the first screen of `ruta` weighs more than it may, or has no limit. */
export function revisarElPeso(ruta, bytes) {
  const tope = TOPES_KB[ruta];
  if (!(bytes / 1000 <= tope)) {
    throw new Error(`the first screen of ${ruta} weighs ${bytes / 1000} kB, and it may ${tope}`);
  }
}

/** Writes in `carpeta` every HTML of its language. Throws if a file to preload is not there. */
function escribir(carpeta, paginas, rutas, stats) {
  const archivosDeLaPagina = (ruta) => {
    const archivos = archivosDe(stats, PRIMERA_PANTALLA[ruta]);
    const falta = archivos.find((f) => !existsSync(join(carpeta, f)));
    if (falta) throw new Error(`${falta} is in the stats but not in ${carpeta}`);
    const bytes = archivos.reduce((suma, f) => suma + statSync(join(carpeta, f)).size, 0);
    revisarElPeso(ruta, bytes);
    console.log(`${join(carpeta, ruta)}: ${archivos.length} files, ${Math.round(bytes / 1000)} kB`);
    return archivos;
  };
  const indice = readFileSync(join(carpeta, 'index.html'), 'utf8');
  const paginasListas = Object.entries(htmlDe(indice, paginas, rutas, archivosDeLaPagina));
  for (const [ruta, html] of paginasListas) {
    // Pages serves /music from music.html with a 200; a music/index.html would cost a redirect to
    // /music/ first.
    mkdirSync(dirname(join(carpeta, ruta)), { recursive: true });
    writeFileSync(join(carpeta, `${ruta}.html`), html);
  }
  console.log(`${carpeta}: ${paginasListas.length} pages`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const carpeta = process.argv[2] || 'dist/angular-examples/browser';
  const rutas = await rutasConocidas();
  const statsDe = (build) =>
    JSON.parse(readFileSync(join(carpeta, '../..', build, 'browser-stats.json'), 'utf8'));
  escribir(carpeta, PAGINAS, rutas, statsDe('angular-examples'));
  const ingles = join(carpeta, 'en');
  if (existsSync(join(ingles, 'index.html'))) {
    escribir(ingles, PAGINAS_EN, rutas, statsDe('angular-examples-en'));
  }
}
