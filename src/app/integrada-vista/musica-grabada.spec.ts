import {
  precargarGolpes,
  precargarGrabada,
  tocarEnLinea,
  type PistaEnLinea,
} from './musica-grabada';

const PISTA: PistaEnLinea = { direccion: 'https://afuera/tema.webm', desde: 180, volumen: 0.3 };

/** An `<audio>` that never touches the network, with what was asked of it in plain sight. */
function audioFalso(play: () => Promise<void> = () => Promise.resolve()) {
  const audio = Object.assign(new EventTarget(), {
    src: '',
    crossOrigin: null as string | null,
    loop: false,
    currentTime: 0,
    play: vi.fn(play),
    pause: vi.fn(),
    load: vi.fn(),
    removeAttribute: vi.fn(() => void (audio.src = '')),
  });
  return audio;
}

function contextoFalso() {
  const gain = {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
  const ctx = Object.assign(new EventTarget(), {
    state: 'running',
    currentTime: 0,
    createGain: () => ({ gain, connect: vi.fn(), disconnect: vi.fn() }),
    createMediaElementSource: () => ({ connect: vi.fn() }),
  });
  return { ctx, gain, salida: () => ({ ctx, salida: {} }) as never };
}

describe('tocarEnLinea', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('empieza en su segundo, pide permiso de origen y entra de a poco cuando suena', () => {
    const { gain, salida } = contextoFalso();
    const audio = audioFalso();
    tocarEnLinea(salida, PISTA, 0.8, vi.fn(), () => audio as never);
    expect(audio).toMatchObject({ src: PISTA.direccion, currentTime: 180, loop: true });
    expect(audio.crossOrigin).toBe('anonymous');
    expect(gain.linearRampToValueAtTime).not.toHaveBeenCalled();
    audio.dispatchEvent(new Event('playing'));
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.3, 0.8);
  });

  it('al apagarla baja y después deja de descargar', () => {
    const { salida } = contextoFalso();
    const audio = audioFalso();
    const alFallar = vi.fn();
    const musica = tocarEnLinea(salida, PISTA, 0.8, alFallar, () => audio as never);
    audio.dispatchEvent(new Event('playing'));
    musica.apagar(0.6);
    expect(audio.src).toBe(PISTA.direccion);
    vi.advanceTimersByTime(700);
    expect(audio.src).toBe('');
    expect(audio.load).toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(alFallar).not.toHaveBeenCalled();
  });

  it('avisa una sola vez si no llega, si tarda demasiado o si no la dejan sonar', async () => {
    for (const romper of ['error', 'tarda', 'play'] as const) {
      const { salida } = contextoFalso();
      const audio = audioFalso(romper === 'play' ? () => Promise.reject(new Error()) : undefined);
      const alFallar = vi.fn();
      tocarEnLinea(salida, PISTA, 0.8, alFallar, () => audio as never);
      if (romper === 'error') audio.dispatchEvent(new Event('error'));
      await vi.advanceTimersByTimeAsync(romper === 'tarda' ? 12_000 : 0);
      audio.dispatchEvent(new Event('error'));
      await vi.advanceTimersByTimeAsync(20_000);
      expect(alFallar, romper).toHaveBeenCalledTimes(1);
      expect(audio.src, romper).toBe('');
    }
  });

  it('frenarla antes de que empiece no cuenta como que falló', async () => {
    const { salida } = contextoFalso();
    const audio = audioFalso(() => Promise.reject(new DOMException('', 'AbortError')));
    const alFallar = vi.fn();
    tocarEnLinea(salida, PISTA, 0.8, alFallar, () => audio as never);
    await vi.advanceTimersByTimeAsync(100);
    expect(alFallar).not.toHaveBeenCalled();
  });

  it('con la pestaña oculta se frena, y al volver sigue', () => {
    const { ctx, salida } = contextoFalso();
    const audio = audioFalso();
    tocarEnLinea(salida, PISTA, 0.8, vi.fn(), () => audio as never);
    ctx.state = 'suspended';
    ctx.dispatchEvent(new Event('statechange'));
    expect(audio.pause).toHaveBeenCalledTimes(1);
    ctx.state = 'running';
    ctx.dispatchEvent(new Event('statechange'));
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it('sin sonido no pide nada, y apagada antes de tiempo no arranca', () => {
    const crear = vi.fn();
    const musica = tocarEnLinea(() => null, PISTA, 0.8, vi.fn(), crear);
    vi.advanceTimersByTime(5000);
    musica.apagar();
    vi.advanceTimersByTime(5000);
    expect(crear).not.toHaveBeenCalled();
  });
});

describe('the decoded loops', () => {
  /** What was fetched, in order, with each download settled by hand. */
  function red() {
    const pedidas: string[] = [];
    const fallar: ((e: Error) => void)[] = [];
    vi.spyOn(window, 'fetch').mockImplementation((ruta) => {
      pedidas.push(String(ruta));
      return new Promise((listo, falla) => {
        fallar.push(falla);
        if (!String(ruta).includes('lenta')) listo(new Response(new ArrayBuffer(4)));
      });
    });
    const ctx = { decodeAudioData: () => Promise.resolve({} as AudioBuffer) };
    const salida = () => ({ ctx, salida: {} }) as never;
    const pedir = (...rutas: string[]) =>
      Promise.all(rutas.map((ruta) => precargarGrabada(salida, ruta)));
    return { pedidas, fallar, salida, pedir };
  }

  it('only the last three used stay: 14 of them were 312 MB', async () => {
    const { pedidas, pedir } = red();
    await pedir('a', 'b', 'c');
    // Used again, it is no longer the oldest.
    await pedir('a', 'd');
    expect(pedidas).toEqual(['a', 'b', 'c', 'd']);
    await pedir('a', 'c', 'd');
    expect(pedidas, 'still here').toEqual(['a', 'b', 'c', 'd']);
    await pedir('b');
    expect(pedidas, 'let go, and asked for again').toEqual(['a', 'b', 'c', 'd', 'b']);
  });

  it('the stings do not count, and none is let go', async () => {
    const { pedidas, salida, pedir } = red();
    const golpes = ['g1', 'g2', 'g3', 'g4'];
    precargarGolpes(salida(), golpes);
    await pedir('a', 'b', 'c');
    precargarGolpes(salida(), golpes);
    await pedir('a', 'b', 'c');
    expect(pedidas).toEqual([...golpes, 'a', 'b', 'c']);
  });

  it('a download let go that fails late does not take the new one with it', async () => {
    const { pedidas, fallar, pedir } = red();
    const vieja = pedir('lenta');
    await pedir('a', 'b', 'c');
    void pedir('lenta');
    expect(pedidas).toEqual(['lenta', 'a', 'b', 'c', 'lenta']);
    fallar[0](new Error('timeout'));
    await vieja;
    void pedir('lenta');
    expect(pedidas.length, 'the second one is still on its way').toBe(5);
  });
});
