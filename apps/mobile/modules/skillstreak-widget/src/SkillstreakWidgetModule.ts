import { requireOptionalNativeModule } from 'expo';

interface Native {
  setWidgetState(json: string): Promise<void>;
  clearWidgetState(): Promise<void>;
}

// Android only before launch (008 FR-013): on iOS the module is absent and both calls are no-ops.
const native = requireOptionalNativeModule<Native>('SkillstreakWidget');

export function setWidgetState(json: string): Promise<void> {
  return native ? native.setWidgetState(json) : Promise.resolve();
}

export function clearWidgetState(): Promise<void> {
  return native ? native.clearWidgetState() : Promise.resolve();
}
