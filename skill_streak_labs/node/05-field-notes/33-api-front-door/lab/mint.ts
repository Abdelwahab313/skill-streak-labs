import { parseArgs } from 'node:util';
import { sign } from './jwt.ts';

const { values } = parseArgs({
  options: {
    sub: { type: 'string', default: '42' },
    ttl: { type: 'string', default: '3600' },
    none: { type: 'boolean', default: false },
    noexp: { type: 'boolean', default: false },
  },
});

const payload = values.noexp
  ? { sub: values.sub }
  : { sub: values.sub, exp: Math.floor(Date.now() / 1000) + Number(values.ttl) };
if (values.none) {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  console.log(`${enc({ alg: 'none', typ: 'JWT' })}.${enc(payload)}.`);
} else {
  console.log(sign(payload, process.env.JWT_SECRET ?? 'lab-only-secret'));
}
