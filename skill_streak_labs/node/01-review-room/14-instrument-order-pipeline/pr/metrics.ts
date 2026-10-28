// This file is the existing internal/metrics package (unchanged by the PR),
// inlined so the exercise runs with zero dependencies. It follows prom-client's
// semantics: a Counter keeps one series per distinct label-value combination,
// registers itself in the default registry on construction, and registering a
// duplicate name throws.

export class Registry {
  private readonly metrics = new Map<string, Counter>();

  registerMetric(c: Counter): void {
    if (this.metrics.has(c.name)) {
      throw new Error(`A metric with the name ${c.name} has already been registered.`);
    }
    this.metrics.set(c.name, c);
  }

  getSingleMetric(name: string): Counter | undefined {
    return this.metrics.get(name);
  }
}

export const register = new Registry();

export interface CounterConfig {
  name: string;
  help: string;
  labelNames?: readonly string[];
  registers?: Registry[];
}

export class Counter {
  readonly name: string;
  readonly help: string;
  private readonly labelNames: readonly string[];
  private readonly series = new Map<string, number>();

  constructor(cfg: CounterConfig) {
    this.name = cfg.name;
    this.help = cfg.help;
    this.labelNames = cfg.labelNames ?? [];
    for (const r of cfg.registers ?? [register]) r.registerMetric(this);
  }

  inc(labels: Record<string, string> = {}, value = 1): void {
    for (const k of Object.keys(labels)) {
      if (!this.labelNames.includes(k)) throw new Error(`Added label "${k}" is not included in initial labelset`);
    }
    const key = this.labelNames.map((n) => labels[n] ?? '').join('\xff');
    this.series.set(key, (this.series.get(key) ?? 0) + value);
  }

  /** How many time series this counter exports. */
  seriesCount(): number {
    return this.series.size;
  }

  total(): number {
    let t = 0;
    for (const v of this.series.values()) t += v;
    return t;
  }
}
