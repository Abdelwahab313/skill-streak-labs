// The parts of expo-sqlite/web/ the shims reach through the `expo-sqlite-web` alias (vite.config.ts).
declare module 'expo-sqlite-web/WorkerChannel' {
  export function workerMessageHandler(event: MessageEvent): void;
  export function invokeWorkerAsync(worker: Worker, type: string, data: unknown): Promise<any>;
  export function invokeWorkerSync(worker: Worker, type: string, data: unknown): any;
}

declare module 'expo-sqlite-web/worker';
