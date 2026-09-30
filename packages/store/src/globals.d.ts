// The timer functions and `atob` every store client has (React Native, browsers, Node); the store's
// tsconfig has no DOM or Node lib, so they are declared here.
declare function setTimeout(handler: () => void, ms: number): unknown;
declare function clearTimeout(handle: unknown): void;
declare function atob(data: string): string;
