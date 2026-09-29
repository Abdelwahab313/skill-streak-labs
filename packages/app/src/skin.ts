// The learner's skin, per install (spec FR-013): `kv.skin`, default terminal. Lives outside
// flows/, which never see it (FR-014). The client provides the value through `SkinContext`.
import { useCallback, useState } from 'react';
import { DEFAULT_SKIN, isSkin, type Skin } from './copy';
import type { StoragePort } from './ports';

export function readSkin(storage: Pick<StoragePort, 'getKv'>): Skin {
  const value = storage.getKv('skin');
  return isSkin(value) ? value : DEFAULT_SKIN;
}

export function useSkin(storage: Pick<StoragePort, 'getKv' | 'setKv'>): { skin: Skin; setSkin(skin: Skin): void } {
  const [skin, set] = useState<Skin>(() => readSkin(storage));
  const setSkin = useCallback(
    (next: Skin) => {
      storage.setKv('skin', next);
      set(next);
    },
    [storage],
  );
  return { skin, setSkin };
}
