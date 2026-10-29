// 014 FR-011: no rendered text may keep a `{name}` placeholder. Watches every DOM test's renders;
// text inside <code> or <pre> is card content, not copy, and is skipped.
import { afterEach, beforeEach } from 'vitest';

const PLACEHOLDER = /\{[A-Za-z]+\}/;
let observer: MutationObserver | null = null;
let found: string[] = [];

function inspect(node: Node) {
  const parent = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element);
  if (parent?.closest('code, pre')) return;
  if (node.nodeType === Node.TEXT_NODE) {
    const m = PLACEHOLDER.exec(node.textContent ?? '');
    if (m) found.push(`"${m[0]}" in "${node.textContent}"`);
    return;
  }
  node.childNodes.forEach(inspect);
  if (node.nodeType === Node.ELEMENT_NODE) {
    for (const name of ['aria-label', 'title', 'placeholder', 'alt']) {
      const m = PLACEHOLDER.exec((node as Element).getAttribute(name) ?? '');
      if (m) found.push(`"${m[0]}" in ${name}`);
    }
  }
}

if (typeof document !== 'undefined') {
  beforeEach(() => {
    found = [];
    observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') inspect(r.target);
        else if (r.type === 'attributes') inspect(r.target);
        else r.addedNodes.forEach(inspect);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });

  afterEach(() => {
    for (const r of observer?.takeRecords() ?? []) r.addedNodes.forEach(inspect);
    observer?.disconnect();
    if (found.length > 0) throw new Error(`unfilled copy placeholder: ${found.join('; ')}`);
  });
}
