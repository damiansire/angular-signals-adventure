// Plays the prototype without a window: node probar.mjs <steps.mjs> [cel|cel-alto|laptop|pc|ventana|acostado] [path]. Real fingers, through CDP.
// The page has to be served already. PUERTO says where, CANAL which browser (msedge, chrome) and CALMA=1 asks for reduced motion.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url)),
  { chromium } = createRequire(resolve(aqui, '../../package.json'))('playwright'),
  [pasos, tamano = 'cel', ruta = ''] = process.argv.slice(2),
  TAMANOS = {
    cel: [360, 640],
    'cel-alto': [412, 780],
    laptop: [1663, 875],
    pc: [3396, 1355],
    acostado: [740, 340],
    ventana: [900, 1300],
  },
  [width, height] = TAMANOS[tamano],
  cel = /cel|acostado/.test(tamano);
mkdirSync(resolve(aqui, 'capturas'), { recursive: true });
const b = await chromium.launch({ headless: true, channel: process.env.CANAL }),
  ctx = await b.newContext({
    viewport: { width, height },
    deviceScaleFactor: cel ? 2 : 1,
    hasTouch: cel,
    isMobile: cel,
    locale: 'es',
    reducedMotion: process.env.CALMA ? 'reduce' : 'no-preference',
  }),
  page = await ctx.newPage(),
  cdp = await ctx.newCDPSession(page);
let errores = 0;
page.on('pageerror', (e) => {
  errores++;
  console.log('ERROR', e.message, (e.stack ?? '').split('\n').slice(1, 4).join(' | '));
});
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) {
    errores++;
    console.log(m.type(), m.text().slice(0, 300));
  }
});
// What is played here is not a real game.
await page.route('**/partida', (r) => r.fulfill({ status: 204 }));
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 10000 });
await cdp.send('Profiler.start');
const espera = (ms) => page.waitForTimeout(ms),
  foto = async (id) => {
    const path = resolve(aqui, 'capturas', tamano + '-' + id + '.png');
    await page.screenshot({ path });
    return path;
  },
  mirar = () => page.evaluate(() => window.juego?.mirar()),
  toque = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    }),
  bajar = async (x, y) => {
    if (cel) await toque('touchStart', x, y);
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
  },
  mover = (x, y) => (cel ? toque('touchMove', x, y) : page.mouse.move(x, y)),
  subir = () => (cel ? toque('touchEnd') : page.mouse.up()),
  tocar = async (x, y) => {
    await bajar(x, y);
    await espera(40);
    await subir();
  },
  arrastrar = async (x0, y0, x1, y1, ms = 400, suelta = true) => {
    await bajar(x0, y0);
    const n = Math.max(3, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      await mover(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      await espera(10);
    }
    if (suelta) await subir();
  };
process.on('uncaughtException', async (e) => {
  console.log('FALLO', e.message.slice(0, 600));
  await b.close();
  process.exit(1);
});
await page.goto(
  'http://localhost:' + (process.env.PUERTO ?? 4390) + '/' + ruta.replace(/^\/+/, '') + '?probar',
);
await page.waitForFunction(() => window.juego);
const luna = async (t, ms = 900, suelta = true) => {
    const m = await mirar(),
      [a, z] = m.arco;
    await arrastrar(m.lunaEn.x, m.lunaEn.y, a.x + (z.x - a.x) * t, m.lunaEn.y, ms, suelta);
    await page.waitForFunction(
      (t) => {
        const m = window.juego.mirar();
        return m.regreso > 0 || Math.abs(m.luna - t) < 0.02 || m.luna === 0;
      },
      t,
      { timeout: 9000 },
    );
  },
  quieto = async (tope = 7000) => {
    try {
      await page.waitForFunction(() => window.juego.mirar().dormido, null, { timeout: tope });
      return true;
    } catch {
      return false;
    }
  },
  // Sows the row in this order, with a touch on each packet.
  sembrar = async () => {
    await espera(1300);
    const sobresQuietos = () =>
      page.waitForFunction(() =>
        window.juego.sobres.every(
          (s) => s.dado || Math.hypot(s.x.x - s.casa.x, s.y.x - s.casa.y) < 9,
        ),
      );
    while (await page.evaluate(() => window.juego.sobres.some((s) => !s.dado))) {
      await sobresQuietos();
      const c = await page.locator('.lugar').first().boundingBox();
      await tocar(c.x + c.width / 2, c.y + c.height / 2);
      await espera(260);
    }
    await page.waitForFunction(() => window.juego.hayLuna());
    await espera(1500);
  },
  fila = async () =>
    (await mirar()).foto
      .map(
        (p) =>
          p.nombre +
          '/' +
          (p.tipo === p.nombre ? '=' : p.tipo) +
          (p.sena === p.id ? '' : '*') +
          p.tamano,
      )
      .join('  '),
  sitio = async (i) => {
    const c = await page.locator('.lugar').nth(i).boundingBox();
    return { x: c.x + c.width / 2, y: c.y + 58 * (await mirar()).s };
  },
  tirar = async (i, alto = 210, ms = 420, suelta = true) => {
    const p = await sitio(i);
    await arrastrar(p.x, p.y, p.x + 8, Math.max(8, p.y - alto), ms, suelta);
  },
  atar = async (nudo) => {
    if (!(await page.evaluate(() => window.juego.dorso()))) {
      await page.locator('.vuelta').click();
      await page.waitForFunction(() => window.juego.mirar().haciaElNudo === 1);
      await espera(120);
    }
    const m = await mirar(),
      a = m.anclas.find((q) => q.nudo === nudo);
    await arrastrar(m.cabo.x, m.cabo.y, a.x + 9, a.y + 6, 420);
  };
try {
  await (
    await import(pathToFileURL(resolve(pasos)).href)
  ).default({
    page,
    cdp,
    foto,
    mirar,
    espera,
    bajar,
    mover,
    subir,
    tocar,
    arrastrar,
    luna,
    quieto,
    sembrar,
    fila,
    sitio,
    tirar,
    atar,
    width,
    height,
    log: console.log,
  });
} catch (e) {
  errores++;
  console.log('FALLO', e.stack.slice(0, 1200));
  await foto('fallo');
}
console.log('errores', errores);
await b.close();
process.exit(errores ? 1 : 0);
