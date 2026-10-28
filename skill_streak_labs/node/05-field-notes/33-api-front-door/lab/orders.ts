import { createServer } from 'node:http';

const port = Number(process.env.PORT ?? 8080);

createServer((req, res) => {
  if (!req.url?.startsWith('/orders')) { res.statusCode = 404; res.end(); return; }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ seen_user: req.headers['x-user-id'] ?? null }));
}).listen(port, () => console.log(`orders listening on :${port}`));
