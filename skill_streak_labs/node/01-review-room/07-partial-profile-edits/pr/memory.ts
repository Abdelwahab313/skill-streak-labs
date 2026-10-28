import { DuplicateEmailError, NotFoundError } from './patch.ts';
import type { Repo, User } from './patch.ts';

// MemRepo mirrors the Postgres repo: save writes every column of the row
// (UPDATE users SET name=$2, email=$3, ... WHERE id=$1); emails are unique.
export class MemRepo implements Repo {
  private readonly rows = new Map<number, User>();

  constructor(...users: User[]) {
    for (const u of users) this.rows.set(u.id, { ...u });
  }

  async get(id: number): Promise<User> {
    const u = this.rows.get(id);
    if (!u) throw new NotFoundError();
    return { ...u };
  }

  async save(u: User): Promise<void> {
    for (const [id, other] of this.rows) {
      if (id !== u.id && other.email === u.email) throw new DuplicateEmailError();
    }
    this.rows.set(u.id, { ...u });
  }
}
