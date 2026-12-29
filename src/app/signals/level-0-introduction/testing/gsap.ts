import { gsap } from 'gsap';

/**
 * How many tweens repeat for ever on something inside `dentro`: each one keeps the whole page awake.
 * Only inside, because GSAP's clock is shared and other specs may leave something on it.
 */
export function repitenSinFin(dentro: Element): number {
  return gsap.globalTimeline
    .getChildren(true, true, false)
    .filter(
      (t) =>
        t instanceof gsap.core.Tween &&
        t.repeat() === -1 &&
        t.targets<unknown>().some((x) => x instanceof Node && dentro.contains(x)),
    ).length;
}
