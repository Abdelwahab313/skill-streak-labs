import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { StatusIcon } from '../../src/components/StatusIcon';

afterEach(cleanup);

it.each(['alert', 'offline', 'tabs'] as const)('%s is a hidden tile with its drawing', (icon) => {
  const { container } = render(<StatusIcon icon={icon} />);
  const tile = container.querySelector('.status-icon')!;
  expect(tile.getAttribute('aria-hidden')).toBe('true');
  expect(tile.getAttribute('data-icon')).toBe(icon);
  expect(tile.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
});
