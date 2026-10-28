import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const port = Number(process.env.PORT ?? 8080);
let hits = 0;
let version = 1;

const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === '/page') {
    console.log(`origin hit #${++hits}`);
    await sleep(200); // make request collapsing visible
    res.setHeader('Cache-Control', 'public, s-maxage=30, max-age=0');
    res.end(`version ${version}\n`);
    return;
  }
  if (path === '/bump') {
    version++;
    res.end(`bumped to ${version}\n`);
    return;
  }
  res.statusCode = 404;
  res.end();
});

server.listen(port, () => console.log(`origin listening on :${port}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
