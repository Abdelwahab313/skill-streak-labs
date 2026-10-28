import { Router } from './router.ts';

export class PostNotFoundError extends Error {
  constructor() {
    super('post not found');
    this.name = 'PostNotFoundError';
  }
}

export interface Post {
  id: number;
  authorId: number;
  body: string;
  createdAt: Date;
}

// PostsNode is one Postgres shard holding a `posts` table with id BIGSERIAL.
export interface PostsNode {
  insert(p: Omit<Post, 'id'>): Promise<number>;
  get(id: number): Promise<Post>;
  byAuthor(authorId: number, limit: number): Promise<Post[]>;
  recent(limit: number, offset: number): Promise<Post[]>;
}

export class Repo {
  private readonly router: Router;

  constructor(...nodes: PostsNode[]) {
    this.router = new Router(nodes);
  }

  async create(p: Omit<Post, 'id'>): Promise<Post> {
    const id = await this.router.for(p.authorId).insert(p);
    return { ...p, id };
  }

  byAuthor(authorId: number, limit: number): Promise<Post[]> {
    return this.router.for(authorId).byAuthor(authorId, limit);
  }

  // get serves /posts/{id} permalinks.
  async get(id: number): Promise<Post> {
    for (const node of this.router.all()) {
      try {
        return await node.get(id);
      } catch (err) {
        if (!(err instanceof PostNotFoundError)) throw err;
      }
    }
    throw new PostNotFoundError();
  }

  // recent serves the global "latest posts" page.
  async recent(limit: number, offset: number): Promise<Post[]> {
    const pages = await Promise.all(this.router.all().map((n) => n.recent(limit, offset)));
    return pages
      .flat()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}
