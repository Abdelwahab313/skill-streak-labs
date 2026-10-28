import { PostNotFoundError } from './repo.ts';
import type { Post, PostsNode } from './repo.ts';

// MemNode mimics one shard for tests: BIGSERIAL ids, newest-first reads.
export class MemNode implements PostsNode {
  private next = 0;
  private readonly posts: Post[] = [];

  async insert(p: Omit<Post, 'id'>): Promise<number> {
    this.next++;
    this.posts.push({ ...p, id: this.next });
    return this.next;
  }

  async get(id: number): Promise<Post> {
    const p = this.posts.find((x) => x.id === id);
    if (!p) throw new PostNotFoundError();
    return p;
  }

  async byAuthor(authorId: number, limit: number): Promise<Post[]> {
    return this.sorted().filter((p) => p.authorId === authorId).slice(0, limit);
  }

  async recent(limit: number, offset: number): Promise<Post[]> {
    return this.sorted().slice(offset, offset + limit);
  }

  private sorted(): Post[] {
    return [...this.posts].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
