// Shape of apps/mobile/assets/content.json: specs/1-mvp/001-daily-loop/contracts/content-bundle.md

export type Input = 'options' | 'order' | 'typed' | 'reveal';

export type Span = { t: string } | { c: string };

export type Block = { p: Span[] } | { code: string; lang: string } | { ul: Span[][] };

export interface Card {
  id: string;
  track: string;
  level: 'L1' | 'L2' | 'L3' | 'L4' | 'BR';
  lesson: number;
  q: number;
  format:
    | 'mcq'
    | 'what-breaks'
    | 'predict-output'
    | 'fill-blank'
    | 'debug-snippet'
    | 'order-steps'
    | 'cloze-config'
    | 'command-recall';
  input: Input;
  /** 1..5; absent in bundles built before 016. */
  difficulty?: number;
  intent?: ('learn' | 'refresh' | 'polish')[];
  title?: string;
  stem: Block[];
  code?: Block[];
  options?: Block[][];
  steps?: Block[][];
  answer: {
    key?: string;
    accepted?: string[];
    reveal?: Block[];
  };
  why: Block[];
  whyNot?: Block[];
  handle?: Block[];
  deeper?: Block[];
  deeperKind?: 'deeper' | 'probe';
}

export interface Lesson {
  track: string;
  level: Card['level'];
  lesson: number;
  title: string;
  domain: string;
}

export interface Bundle {
  version: string;
  tracks: string[];
  /** Absent in bundles built before 016. */
  lessons?: Lesson[];
  cards: Card[];
}
