import { createServer } from 'node:http';
import { verify } from './jwt.ts';

const port = Number(process.env.PORT ?? 8080);
const secret = process.env.JWT_SECRET ?? 'lab-only-secret';

createServer((req, res) => {
  if (req.url !== '/validate') { res.statusCode = 404; res.end(); return; }
  const auth = req.headers.authorization ?? '';
  const claims = auth.startsWith('Bearer ') ? verify(auth.slice(7), secret) : null;
  if (!claims) { res.statusCode = 401; res.end(); return; }
  res.setHeader('X-Auth-User', claims.sub);
  res.end();
}).listen(port, () => console.log(`auth listening on :${port}`));
