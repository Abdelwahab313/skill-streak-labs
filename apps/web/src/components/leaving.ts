const UNIQUE = /^(id|name|for|role|tabindex|autofocus|data-testid|data-anchor|data-enter|aria-.*)$/;

/**
 * An exit motion that never blocks (014 FR-037, motion rule 1): a still copy of `node` is appended to
 * `parent` with `data-leaving`, plays its CSS exit and removes itself when that ends. The copy is
 * inert, hidden from assistive tech and stripped of ids, roles, test ids and anchors, so the live
 * screen underneath is the only one anything can reach. Without the Web Animations API nothing could
 * remove the copy on time, so none is made.
 */
export function playOut(node: HTMLElement, parent: Node, dress?: (copy: HTMLElement) => void): void {
  if (typeof node.getAnimations !== 'function') return;
  const copy = node.cloneNode(true) as HTMLElement;
  for (const el of [copy, ...copy.querySelectorAll('*')]) {
    for (const a of [...el.attributes]) if (UNIQUE.test(a.name)) el.removeAttribute(a.name);
  }
  copy.setAttribute('data-leaving', '');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  dress?.(copy);
  parent.appendChild(copy);
  const gone = () => copy.remove();
  Promise.all(copy.getAnimations({ subtree: true }).map((a) => a.finished)).then(gone, gone);
}
