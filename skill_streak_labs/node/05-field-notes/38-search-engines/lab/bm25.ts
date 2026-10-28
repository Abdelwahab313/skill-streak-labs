// Run: node lab/bm25.ts
type Posting = { doc: number; tf: number };

const K1 = 1.2;
const B = 0.75;

const tokenize = (s: string): string[] => s.toLowerCase().split(/[^a-z]+/).filter(Boolean);

class Index {
  private postings = new Map<string, Posting[]>();
  private lengths: number[] = [];

  get size(): number {
    return this.lengths.length;
  }

  add(body: string): number {
    const id = this.lengths.length;
    const terms = tokenize(body);
    this.lengths.push(terms.length);
    const tf = new Map<string, number>();
    for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const [t, n] of tf) {
      const list = this.postings.get(t) ?? [];
      list.push({ doc: id, tf: n });
      this.postings.set(t, list);
    }
    return id;
  }

  search(query: string, k = 5): Array<{ doc: number; score: number }> {
    const N = this.lengths.length;
    const avgdl = this.lengths.reduce((a, b) => a + b, 0) / N;
    const scores = new Map<number, number>();
    for (const t of new Set(tokenize(query))) {
      const list = this.postings.get(t);
      if (!list) continue;
      const idf = Math.log(1 + (N - list.length + 0.5) / (list.length + 0.5));
      for (const { doc, tf } of list) {
        const norm = tf + K1 * (1 - B + (B * this.lengths[doc]!) / avgdl);
        scores.set(doc, (scores.get(doc) ?? 0) + (idf * tf * (K1 + 1)) / norm);
      }
    }
    return [...scores].map(([doc, score]) => ({ doc, score })).sort((a, b) => b.score - a.score).slice(0, k);
  }
}

// Deterministic corpus: 500 docs of filler, plus two planted docs.
let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const filler = ['redis', 'cache', 'postgres', 'vacuum', 'node', 'event', 'loop', 'index', 'shard', 'replica', 'queue', 'retry'];
const words = (n: number) => Array.from({ length: n }, () => filler[Math.floor(rand() * filler.length)]).join(' ');

const idx = new Index();
for (let i = 0; i < 498; i++) idx.add(words(20 + Math.floor(rand() * 40)));
const shortDoc = idx.add('kafka consumer lag kafka');
const longDoc = idx.add(`kafka ${words(150)} kafka`);
const oneMention = idx.add(`kafka ${words(10)}`);

console.log(`docs=${idx.size} short=${shortDoc} long=${longDoc} oneMention=${oneMention}`);
for (const r of idx.search('kafka')) console.log(`  doc ${r.doc}  score ${r.score.toFixed(3)}`);
const [top] = idx.search('kafka');
console.log(`short doc (tf=2) outranks long doc (tf=2): ${top?.doc === shortDoc}`);
