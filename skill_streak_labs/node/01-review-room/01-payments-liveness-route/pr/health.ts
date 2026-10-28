import type { IncomingMessage, ServerResponse } from 'node:http';

// Pinger is satisfied by our pg Pool wrapper.
export interface Pinger {
  ping(signal?: AbortSignal): Promise<void>;
}

// PSPClient is the subset of the payment provider client the check needs.
export interface PSPClient {
  getBalance(signal?: AbortSignal): Promise<number>;
}

export interface CheckResult {
  name: string;
  status: 'up' | 'down';
  error?: string;
}

export interface HealthResponse {
  status: 'up' | 'down';
  version: string;
  checks: CheckResult[];
}

export class Checker {
  db: Pinger;
  psp: PSPClient;
  version: string;

  constructor(db: Pinger, psp: PSPClient, version: string) {
    this.db = db;
    this.psp = psp;
    this.version = version;
  }

  handle = async (_req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const body: HealthResponse = { status: 'up', version: this.version, checks: [] };
    body.checks.push(await run('postgres', () => this.db.ping()));
    body.checks.push(await run('psp', async () => { await this.psp.getBalance(); }));

    for (const check of body.checks) {
      if (check.status !== 'up') body.status = 'down';
    }

    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(body));
  };
}

async function run(name: string, check: () => Promise<void>): Promise<CheckResult> {
  try {
    await check();
    return { name, status: 'up' };
  } catch (err) {
    return { name, status: 'down', error: (err as Error).message };
  }
}
