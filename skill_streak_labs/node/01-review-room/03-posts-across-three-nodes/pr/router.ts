import { createHmac, randomBytes } from 'node:crypto';
import type { PostsNode } from './repo.ts';

// Router maps an author to one of the posts shards.
export class Router {
  private readonly salt: Buffer;
  private readonly nodes: PostsNode[];

  constructor(nodes: PostsNode[], salt: Buffer = randomBytes(16)) {
    this.nodes = nodes;
    this.salt = salt;
  }

  for(authorId: number): PostsNode {
    return this.nodes[this.index(authorId)]!;
  }

  all(): PostsNode[] {
    return this.nodes;
  }

  private index(authorId: number): number {
    const digest = createHmac('sha256', this.salt).update(String(authorId)).digest();
    return Number(digest.readBigUInt64BE(0) % BigInt(this.nodes.length));
  }
}
