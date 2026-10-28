// node lab/sse.ts [connections=2000]   measure: server + N SSE clients in one process
// node lab/sse.ts serve                 keep /poll and /sse running on :8080 for curl
// Reports heap/RSS per open connection. Raise `ulimit -n` above 2*N first.
import http from 'node:http';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

const serveOnly = process.argv[2] === 'serve';
const N = serveOnly ? 0 : Number(process.argv[2] ?? 2000);
const clients = new Set<http.ServerResponse>();

const server = http.createServer((req, res) => {
  if (req.url === '/poll') {
    res.end(`${Date.now()}\n`);
    return;
  }
  if (req.url === '/sse') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  res.statusCode = 404;
  res.end();
});
server.maxConnections = N + 10;
server.listen(serveOnly ? 8080 : 0);
await once(server, 'listening');
const port = (server.address() as { port: number }).port;

let tick = 0;
const ticker = setInterval(() => {
  tick++;
  for (const res of clients) res.write(`id: ${tick}\ndata: tick ${tick}\n\n`);
}, 1000);

if (serveOnly) {
  console.log('serving /poll and /sse on http://localhost:8080 (Ctrl-C to stop)');
} else {
  await measure();
}

async function measure() {
  const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
  globalThis.gc?.();
  const before = process.memoryUsage();

  const agent = new http.Agent({ keepAlive: false, maxSockets: Infinity });
  let events = 0;
  const reqs: http.ClientRequest[] = [];
  await Promise.all(
    Array.from({ length: N }, async () => {
      const r = http.get({ port, path: '/sse', agent });
      reqs.push(r);
      const [res] = (await once(r, 'response')) as [http.IncomingMessage];
      res.on('data', () => events++);
    }),
  );
  await sleep(2500);
  globalThis.gc?.();
  const after = process.memoryUsage();

  console.log(`open SSE connections: ${clients.size}, events received: ${events}`);
  console.log(`rss ${mb(before.rss)} -> ${mb(after.rss)} MB, heapUsed ${mb(before.heapUsed)} -> ${mb(after.heapUsed)} MB`);
  console.log(
    `≈ ${(((after.rss - before.rss) / N) / 1024).toFixed(1)} KB RSS per connection (server + client side, same process)`,
  );

  const p = await fetch(`http://localhost:${port}/poll`);
  console.log(`/poll -> ${(await p.text()).trim()}`);

  clearInterval(ticker);
  for (const r of reqs) r.destroy();
  server.closeAllConnections();
  server.close();
}
