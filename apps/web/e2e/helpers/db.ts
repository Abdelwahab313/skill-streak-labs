// Server rows through psql in the ss-pg container (the 003/010 dev database). E2E_DB names the database.
import { execFileSync } from 'node:child_process';

const DB = process.env.E2E_DB ?? 'lane_b';

export function sql(query: string): string {
  return execFileSync('docker', ['exec', '-i', 'ss-pg', 'psql', '-U', 'postgres', '-d', DB, '-Atq', '-v', 'ON_ERROR_STOP=1'], { input: query, encoding: 'utf8' }).trim();
}

export function count(query: string): number {
  return Number(sql(query));
}
