const NS = 'http://www.w3.org/2000/svg';

export type Atributos = Readonly<Record<string, string | number>>;

/** Crea un elemento SVG ya colgado de su padre: los dibujos imperativos se arman de a nodos. */
export function el<K extends keyof SVGElementTagNameMap>(
  padre: Element,
  tag: K,
  attrs: Atributos = {},
): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  padre.appendChild(n);
  return n;
}

const puestos = new WeakMap<SVGElement, Record<string, string>>();

/**
 * Sets the attributes of a node that is drawn on every frame. What did not change is not written, and
 * what reaches opacity 0 leaves the tree: a transparent node is painted and layered on every frame
 * like any other.
 *
 * What was set is remembered here and not read back, so nobody else may write the same attributes, nor
 * the inline `display` of a node whose opacity is set.
 */
export function fijar(n: SVGElement, attrs: Atributos): void {
  let puesto = puestos.get(n);
  if (!puesto) puestos.set(n, (puesto = {}));
  for (const k in attrs) {
    const v = String(attrs[k]);
    if (puesto[k] === v) continue;
    if (k === 'opacity' && (v === '0') !== (puesto[k] === '0')) {
      n.style.display = v === '0' ? 'none' : '';
    }
    puesto[k] = v;
    n.setAttribute(k, v);
  }
}
