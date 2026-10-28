// node lab/pagination.ts
// Offset vs keyset (cursor) pagination over a list that changes between page requests.
type Order = { id: number; createdAt: number };

let nextId = 1;
const orders: Order[] = [];
const t0 = 1_700_000_000_000;
for (let g = 100; g >= 1; g--) orders.push({ id: nextId++, createdAt: t0 - g * 1000 });

// ORDER BY created_at DESC, id DESC
const sorted = () => [...orders].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);

function offsetPage(limit: number, offset: number): Order[] {
  return sorted().slice(offset, offset + limit);
}

type Cursor = { createdAt: number; id: number };
const encode = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString('base64url');
const decode = (s: string): Cursor => JSON.parse(Buffer.from(s, 'base64url').toString());

// WHERE (created_at, id) < ($cursor.createdAt, $cursor.id)
function cursorPage(limit: number, cursor?: string): { rows: Order[]; next: string } {
  const c = cursor ? decode(cursor) : undefined;
  const rows = sorted()
    .filter((o) => !c || o.createdAt < c.createdAt || (o.createdAt === c.createdAt && o.id < c.id))
    .slice(0, limit);
  const last = rows.at(-1)!;
  return { rows, next: encode({ createdAt: last.createdAt, id: last.id }) };
}

const insertNew = (n: number) => {
  for (let i = 0; i < n; i++) orders.push({ id: nextId++, createdAt: t0 + i });
};
const overlap = (a: Order[], b: Order[]) => b.filter((o) => a.some((x) => x.id === o.id)).length;

const o1 = offsetPage(20, 0);
const c1 = cursorPage(20);
insertNew(5);
const o2 = offsetPage(20, 20);
const c2 = cursorPage(20, c1.next);
console.log(`offset: page 2 repeats ${overlap(o1, o2)} rows from page 1`);
console.log(`cursor: page 2 repeats ${overlap(c1.rows, c2.rows)} rows from page 1`);
console.log(`cursor token is opaque: ${c1.next}`);

// PATCH /users/me with an allowlist: unknown or privileged fields are dropped, null means "clear".
const user = { id: 7, name: 'Ann', bio: 'hi' as string | null, role: 'user' };
const body: Record<string, unknown> = JSON.parse('{"name":"x","role":"admin","bio":null}');
const allowed = ['name', 'bio'] as const;
for (const k of allowed) if (Object.hasOwn(body, k)) (user as Record<string, unknown>)[k] = body[k];
console.log(`patch: name=${user.name} bio=${user.bio} role=${user.role}`);
