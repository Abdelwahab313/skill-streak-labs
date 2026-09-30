/* global process, URL */
// A stand-in for Supabase's JWKS endpoint, for e2e only: the local API is started with
// SUPABASE_URL=http://localhost:9999 and trusts tokens signed with e2e-key.json (a test key, not a secret).
// Run: node apps/web/e2e/helpers/jwks.mjs
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const pub = JSON.parse(readFileSync(new URL('./e2e-key.json', import.meta.url), 'utf8'));
delete pub.d;
const body = JSON.stringify({ keys: [pub] });
createServer((req, res) => {
  if (req.url === '/auth/v1/.well-known/jwks.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(body);
  } else {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.JWKS_PORT ?? 9999));
