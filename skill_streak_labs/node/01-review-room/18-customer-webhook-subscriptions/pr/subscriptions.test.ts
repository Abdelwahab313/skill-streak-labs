import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SubscriptionsHandler, withAccount, type PingResult, type Store, type Subscription } from './subscriptions.ts';

class MemStore implements Store {
  subs = new Map<string, Subscription>();
  async create(s: Subscription): Promise<void> {
    this.subs.set(s.id, s);
  }
  async listByAccount(acct: number): Promise<Subscription[]> {
    return [...this.subs.values()].filter((s) => s.account_id === acct);
  }
  async delete(id: string): Promise<void> {
    if (!this.subs.delete(id)) throw new Error('not found');
  }
}

async function listen(handler: RequestListener): Promise<{ server: Server; url: string }> {
  const server = createServer(handler);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}` };
}

function close(server: Server): void {
  server.closeAllConnections();
  server.close();
}

test('create sends ping', async () => {
  let pinged = false;
  const target = await listen((_req, res) => {
    pinged = true;
    res.writeHead(200).end();
  });
  const h = new SubscriptionsHandler(new MemStore());
  const api = await listen((req, res) => {
    withAccount(req, 42);
    void h.create(req, res);
  });
  try {
    const res = await fetch(`${api.url}/v2/webhooks`, {
      method: 'POST',
      body: JSON.stringify({ url: `${target.url}/hooks`, events: ['order.created'] }),
    });
    assert.equal(res.status, 201);
    const body = (await res.json()) as { subscription: Subscription; ping: PingResult };
    assert.ok(pinged);
    assert.equal(body.ping.status_code, 200);
    assert.match(body.subscription.secret, /^whsec_/);
  } finally {
    close(api.server);
    close(target.server);
  }
});

test('create rejects bad url', async () => {
  const h = new SubscriptionsHandler(new MemStore());
  const api = await listen((req, res) => void h.create(req, res));
  try {
    for (const u of ['ftp://example.com', 'http://localhost:8080/x', 'not a url']) {
      const res = await fetch(`${api.url}/v2/webhooks`, { method: 'POST', body: JSON.stringify({ url: u }) });
      await res.text();
      assert.equal(res.status, 400, u);
    }
  } finally {
    close(api.server);
  }
});
