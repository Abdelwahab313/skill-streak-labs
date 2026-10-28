import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

export interface BuildInfo {
  version: string;
  commit: string;
}

// currentBuild reads values baked into the image at build time:
//   docker build --build-arg APP_VERSION=$TAG --build-arg GIT_SHA=$CI_COMMIT_SHA
// (the Dockerfile copies both build args into ENV).
export function currentBuild(env: NodeJS.ProcessEnv = process.env): BuildInfo {
  return {
    version: env['APP_VERSION'] || 'dev',
    commit: env['GIT_SHA'] || 'unknown',
  };
}

interface HealthzResponse {
  status: 'ok';
  version: string;
  commit: string;
  uptimeSeconds: number;
}

// healthz is a liveness endpoint: it answers as long as the process can
// serve HTTP and deliberately checks no dependencies (readiness is /readyz).
export function healthz(build: BuildInfo, elapsedMs: () => number = monotonicSince(performance.now())) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    const body: HealthzResponse = {
      status: 'ok',
      version: build.version,
      commit: build.commit,
      uptimeSeconds: Math.floor(elapsedMs() / 1000),
    };
    const json = JSON.stringify(body);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', Buffer.byteLength(json));
    res.end(req.method === 'HEAD' ? undefined : json);
  };
}

function monotonicSince(start: number): () => number {
  return () => performance.now() - start;
}
