/**
 * The numbers of the cinematics that are not a chapter. Kept out of `cinematica-guion.ts` because the
 * view needs them at start, and that file brings the whole script of the prologue with it.
 */
export const CAPITULO_FINAL = 12;

/**
 * The revelation: it goes after chapter 11 and before the ending, although its number is higher. It
 * is the next to last stage (`docs/historia/recorrido.md`), and it did not fit in chapter 11.
 */
export const CAPITULO_REVELACION = 13;

/**
 * The epilogue, after the ending and in both of its branches (ADR 0041): the hill with all of them
 * together, then the fleet. With the exit half open the captain says "Todavía no." (`c12-casa`):
 * the hill is still this world, and "Sin apuro." is what that "not yet" becomes.
 */
export const CAPITULO_EPILOGO_COLINA = 14;
export const CAPITULO_EPILOGO_FLOTA = 15;

/** What plays after the ending, in order. The last one is also the story's last frame. */
export const EPILOGO = [CAPITULO_EPILOGO_COLINA, CAPITULO_EPILOGO_FLOTA] as const;
