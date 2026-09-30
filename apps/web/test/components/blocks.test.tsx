import { cleanup, render } from '@testing-library/react';
import { SkinContext } from 'app';
import type { Block } from 'core';
import { afterEach, describe, expect, it } from 'vitest';
import { Blocks } from '../../src/components/Blocks';

afterEach(cleanup);

const blocks: Block[] = [
  { p: [{ t: 'run ' }, { c: 'go test' }, { t: ' first' }] },
  { code: 'func main() {}\n\tfmt.Println()', lang: 'go' },
  { ul: [[{ t: 'one' }], [{ c: 'two' }]] },
];

describe('Blocks', () => {
  it('renders p, pre code and ul with code spans as <code>', () => {
    const { container } = render(<Blocks blocks={blocks} />);
    const p = container.querySelector('p')!;
    expect(p.textContent).toBe('run go test first');
    expect(p.querySelector('code')!.textContent).toBe('go test');
    const pre = container.querySelector('pre')!;
    expect(pre.dataset.lang).toBe('go');
    expect(pre.querySelector('code')!.textContent).toBe('func main() {}\n\tfmt.Println()');
    const items = container.querySelectorAll('ul > li');
    expect(items).toHaveLength(2);
    expect(items[1]!.querySelector('code')!.textContent).toBe('two');
    expect(container.querySelector('.blocks')!.hasAttribute('data-muted')).toBe(false);
  });

  it('marks muted blocks and takes the bullet from the skin', () => {
    const { container } = render(
      <SkinContext.Provider value="plain">
        <Blocks blocks={[{ ul: [[{ t: 'x' }]] }]} muted />
      </SkinContext.Provider>,
    );
    expect(container.querySelector('.blocks')!.hasAttribute('data-muted')).toBe(true);
    expect(container.querySelector('li')!.textContent).toBe('•x');
    cleanup();
    render(<Blocks blocks={[{ ul: [[{ t: 'x' }]] }]} />);
    expect(document.querySelector('li')!.textContent).toBe('-x');
  });
});
