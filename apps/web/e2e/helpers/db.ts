// Server rows through psql in a Postgres container. E2E_PG names the container (default ss-pg, the shared
// 003/010 dev database) and E2E_DB the database; content-version.spec.ts rewrites content.bundle there.
import { execFileSync } from 'node:child_process';

const PG = process.env.E2E_PG ?? 'ss-pg';
const DB = process.env.E2E_DB ?? 'lane_b';

export function sql(query: string): string {
  return execFileSync('docker', ['exec', '-i', PG, 'psql', '-U', 'postgres', '-d', DB, '-Atq', '-v', 'ON_ERROR_STOP=1'], { input: query, encoding: 'utf8' }).trim();
}

export function count(query: string): number {
  return Number(sql(query));
}
