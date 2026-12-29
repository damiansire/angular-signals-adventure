// Serves the prototype: node servir.mjs [port] [--red]. Only for this computer, or for the whole network with --red, to
// open it on a phone. What is played is written in partidas/, in this folder, and it goes nowhere else.
import { createServer } from 'node:http';
import { appendFile, mkdir, readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url)),
  sitio = join(aqui, process.env.DIST ?? 'dist', 'browser'),
  enLaRed = process.argv.includes('--red'),
  puerto = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 4390),
  TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };

/**
 * One line for what the page sends each time. Only from this page, and up to a size each day. The name has to be of this
 * computer: any other one could be pointed here by another site.
 */
async function guardar(pide) {
  const { origin, host } = pide.headers;
  if (!/^(localhost|\d+(\.\d+){3})(:\d+)?$/.test(host ?? '')) return 403;
  if (!origin || new URL(origin).host !== host) return 403;
  // Or an accent that arrives in two pieces would be lost.
  pide.setEncoding('utf8');
  let cuerpo = '';
  for await (const t of pide) if ((cuerpo += t).length > 200_000) return 413;
  const ahora = new Date().toISOString(),
    archivo = join(aqui, 'partidas', ahora.slice(0, 10) + '.jsonl'),
    linea = JSON.stringify({ ahora, ...JSON.parse(cuerpo) }) + '\n';
  await mkdir(join(aqui, 'partidas'), { recursive: true });
  const lleva = await stat(archivo).then(
    (s) => s.size,
    () => 0,
  );
  if (lleva + linea.length > 20_000_000) return 507;
  await appendFile(archivo, linea);
  return 204;
}

createServer(async (pide, da) => {
  try {
    const ruta = normalize(decodeURIComponent(new URL(pide.url, 'http://x').pathname));
    if (pide.method === 'POST' && ruta === sep + 'partida')
      return da.writeHead(await guardar(pide)).end();
    // Every address without an extension is the page: it looks at the path to know which garden it is.
    const archivo = join(sitio, extname(ruta) ? ruta : 'index.html');
    if (!archivo.startsWith(sitio + sep)) return da.writeHead(403).end();
    const datos = await readFile(archivo);
    da.writeHead(200, {
      'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    }).end(datos);
  } catch {
    da.writeHead(404).end();
  }
}).listen(puerto, enLaRed ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('http://localhost:' + puerto + '/');
  if (!enLaRed) return;
  for (const r of Object.values(networkInterfaces()).flat())
    if (r.family === 'IPv4' && !r.internal && !r.address.startsWith('169.254'))
      console.log('http://' + r.address + ':' + puerto + '/');
});
