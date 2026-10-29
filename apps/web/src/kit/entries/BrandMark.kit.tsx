import { BrandMark } from '../../components/BrandMark';
import type { KitEntry } from '../types';

export const kit: KitEntry = {
  name: 'Brand mark',
  states: [
    { label: 'wordmark', render: () => <BrandMark /> },
    { label: 'glyph only', render: () => <BrandMark glyphOnly /> },
  ],
};
