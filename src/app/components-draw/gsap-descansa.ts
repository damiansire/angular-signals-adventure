import { gsap } from 'gsap';

/**
 * Imported for what it does. GSAP asks for every frame while something moves, and looks only every 120
 * whether something still does: after the last tween the page stayed awake two seconds more, and six in
 * a slow phone, with nothing to draw. Now it looks every 10.
 */
gsap.config({ autoSleep: 10 });
