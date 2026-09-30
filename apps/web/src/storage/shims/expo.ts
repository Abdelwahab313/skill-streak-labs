// What expo-sqlite's web module reads from 'expo': a module base class with an event emitter,
// `registerWebModule` (instantiate) and `requireNativeModule` (never on the web).
type Listener = (...args: unknown[]) => void;

export class NativeModule {
  private listeners = new Map<string, Set<Listener>>();

  addListener(event: string, listener: Listener): { remove(): void } {
    const set = this.listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(event, set);
    return { remove: () => void set.delete(listener) };
  }

  removeListener(event: string, listener: Listener): void {
    this.listeners.get(event)?.delete(listener);
  }

  removeAllListeners(event?: string): void {
    if (event === undefined) this.listeners.clear();
    else this.listeners.delete(event);
  }

  emit(event: string, ...args: unknown[]): void {
    for (const l of this.listeners.get(event) ?? []) l(...args);
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size ?? 0;
  }
}

export function registerWebModule<T extends NativeModule>(Module: new () => T, _name: string): T {
  return new Module();
}

export function requireNativeModule(name: string): never {
  throw new Error(`${name}: no native module on the web`);
}
