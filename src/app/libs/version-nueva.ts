/**
 * A deploy replaces every chunk on GitHub Pages: a tab opened before it keeps the old `main`, and the
 * first lazy `import()` after the deploy asks for a file that is gone. Nothing waits for that error,
 * so the scene that needed the chunk froze on its last frame (the prologue's title, with no film
 * after it). Reloading loads the new version, and the saved game puts the player back where they were.
 *
 * Without a connection the same import fails the same way, and there a reload leaves the browser's
 * error page instead of the game: that one waits for the network to come back.
 */

/** What each engine says when a dynamic import's file does not load. */
const SIN_EL_ARCHIVO = [
  'Failed to fetch dynamically imported module', // Chromium
  'error loading dynamically imported module', // Firefox
  'Importing a module script failed', // Safari
];

/**
 * What Angular throws when a `@defer` block without `@error` cannot load its chunk (NG0750). In a
 * production build it drops the import's own message and keeps only the code, so the prologue's
 * minigame sheet never appeared and the story waited on it forever.
 */
const DEFER_SIN_CARGAR = -750;

export function esArchivoDeOtraVersion(error: unknown): boolean {
  if (error instanceof Error && (error as { code?: unknown }).code === DEFER_SIN_CARGAR)
    return true;
  const mensaje =
    error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  return mensaje !== undefined && SIN_EL_ARCHIVO.some((m) => mensaje.includes(m));
}

/**
 * Below this, a reload already happened and the chunk is still missing: the network, not a deploy.
 * Reloading again would loop forever.
 */
export const ENTRE_RECARGAS_MS = 30_000;

export function puedeRecargar(ahora: number, ultimaRecarga: number | null): boolean {
  return ultimaRecarga === null || ahora - ultimaRecarga >= ENTRE_RECARGAS_MS;
}

const CLAVE = 'version-nueva:recarga';

function direccion({ location: { pathname, search, hash } }: Window): string {
  return pathname + search + hash;
}

/** Opens `destino` in the new version; without one, where they are. */
function abrir(ventana: Window, destino: string | undefined): void {
  // Already there, assign() could bring back the cached page of the old version: reload() asks again.
  if (destino === undefined || destino === direccion(ventana)) ventana.location.reload();
  else ventana.location.assign(destino);
}

/** The last chunk that failed offline: where they were, and the address they were going to. */
const sinRed = new WeakMap<
  Window,
  { error: unknown; desde: string; destino: string | undefined }
>();

/** A stable reference: however many chunks fail offline, the window keeps a single listener. */
function recargarConRed(evento: Event): void {
  const ventana = evento.currentTarget as Window;
  const espera = sinRed.get(ventana);
  // Nothing happened when they chose, and they may have gone on: then it does not take them away.
  abrir(ventana, espera?.desde === direccion(ventana) ? espera.destino : undefined);
}

/**
 * Reloads once if `error` is a chunk of a version that is no longer published; offline, when the
 * network is back. `destino` is the address they were going to: without it, the new version opens
 * where they are. True when the error is taken care of.
 */
export function recargarSiEsOtraVersion(
  error: unknown,
  ventana: Window,
  destino?: string,
): boolean {
  if (!esArchivoDeOtraVersion(error)) return false;
  if (!ventana.navigator.onLine) {
    // The router tells where they were going, puts back in the bar the last address it knows (not the
    // one of a stage, which is written behind its back) and only then throws the same error, without
    // an address: that second time it keeps the first `destino`, and where they are is the bar of now.
    const espera = sinRed.get(ventana);
    if (espera && espera.error === error && destino === undefined)
      espera.desde = direccion(ventana);
    else sinRed.set(ventana, { error, desde: direccion(ventana), destino });
    // No loop guard here: each of these reloads needs the network to have come back.
    ventana.addEventListener('online', recargarConRed, { once: true });
    return true;
  }
  const ahora = Date.now();
  try {
    const guardada = ventana.sessionStorage.getItem(CLAVE);
    if (!puedeRecargar(ahora, guardada === null ? null : Number(guardada))) return false;
    ventana.sessionStorage.setItem(CLAVE, String(ahora));
  } catch {
    // Without storage there is no loop guard: better a frozen scene than endless reloads.
    return false;
  }
  abrir(ventana, destino);
  return true;
}
