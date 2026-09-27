import { render, screen } from '@testing-library/react-native';
import type { Block } from 'core';
import { Blocks } from '../src/components/Blocks';

const blocks: Block[] = [
  { p: [{ t: 'Call ' }, { c: 'append' }, { t: ' on a nil slice.' }] },
  { code: 'package main\n\nfunc main() { var s []int; s = append(s, 1) }', lang: 'go' },
  { ul: [[{ t: 'first item' }], [{ c: 'make([]int, 0)' }, { t: ' second item' }]] },
];

describe('Blocks', () => {
  it('renders a paragraph, a code block and a bullet list', async () => {
    await render(<Blocks blocks={blocks} />);

    expect(screen.getByText('Call append on a nil slice.')).toBeTruthy();
    expect(screen.getByText('append')).toBeTruthy();
    expect(screen.getByText(/func main\(\)/)).toBeTruthy();
    expect(screen.getByText('first item')).toBeTruthy();
    expect(screen.getByText('make([]int, 0)')).toBeTruthy();
    expect(screen.getAllByText('-')).toHaveLength(2);
  });
});
