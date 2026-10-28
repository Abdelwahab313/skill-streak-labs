import { createHmac } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { WorkerPool } from './worker.ts';

// Default secret used when WEBHOOK_SECRET is not set (e.g. local development).
const DEFAULT_SECRET = 'whsec_3f9a1c7e2b8d4f60a1e5c9b7d2f8a4e6';

/**
 * Represents an incoming webhook event from the payment provider.
 */
export interface WebhookEvent {
  id: string;
  type: string;
  created_at: number;
  data: Record<string, unknown>;
}

/**
 * Handles incoming webhook HTTP requests.
 */
export class WebhookReceiver {
  private readonly secret: string;
  private readonly pool: WorkerPool;

  /**
   * Creates a new WebhookReceiver with the given worker pool.
   */
  constructor(pool: WorkerPool) {
    this.secret = process.env.WEBHOOK_SECRET || DEFAULT_SECRET;
    this.pool = pool;
  }

  /**
   * Request listener compatible with http.createServer().
   */
  handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    // Read the request body
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(chunk as Buffer);
    }
    const body = Buffer.concat(chunks).toString('utf8');
    console.log(`received webhook: ${body}`);

    // Parse the event
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(body);
    } catch {
      this.respond(res, 400, { error: 'invalid JSON' });
      return;
    }

    // Verify the signature to ensure the webhook is authentic
    const signature = String(req.headers['x-provider-signature'] ?? '');
    const timestamp = String(req.headers['x-provider-timestamp'] ?? '');
    if (!this.verifySignature(payload, timestamp, signature)) {
      this.respond(res, 401, { error: 'invalid signature' });
      return;
    }

    const event = payload as unknown as WebhookEvent;

    // Enqueue the event for asynchronous processing so we respond quickly
    this.pool.submit(event);

    // Acknowledge receipt
    this.respond(res, 200, { received: true });
  };

  /**
   * Checks the HMAC-SHA256 signature of the payload.
   */
  private verifySignature(payload: Record<string, unknown>, timestamp: string, signature: string): boolean {
    if (!/^\d+$/.test(timestamp)) {
      return false;
    }

    // Normalize the payload to ensure consistent signature computation
    const normalized = JSON.stringify(payload);

    const expected = createHmac('sha256', this.secret)
      .update(`${timestamp}.`)
      .update(normalized)
      .digest('hex');

    return expected === signature;
  }

  private respond(res: ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  }
}

/**
 * Computes the signature for a payload. Useful for tests and tooling.
 */
export function sign(secret: string, timestamp: Date, body: string): { timestamp: string; signature: string } {
  const ts = String(Math.floor(timestamp.getTime() / 1000));
  const signature = createHmac('sha256', secret).update(`${ts}.`).update(body).digest('hex');
  return { timestamp: ts, signature };
}
