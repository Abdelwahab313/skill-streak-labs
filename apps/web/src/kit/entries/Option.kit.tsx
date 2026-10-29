import type { Block, Card } from 'core';
import { Option } from '../../components/Option';
import { OptionsInput } from '../../components/OptionsInput';
import type { KitEntry } from '../types';

const noop = () => {};
const p = (t: string): Block[] => [{ p: [{ t }] }];
const text = p('Show it to a colleague with minimal context on the task; if they would be confused, the model will be too');
const code: Block[] = [{ p: [{ c: "Additional properties are not allowed ('units' was unexpected)" }] }];
const card: Card = {
  id: 'kit-options', track: 'agentic-engineering', level: 'L2', lesson: 1, q: 1, format: 'mcq', input: 'options',
  stem: p('stem'), why: p('why'),
  options: [p('Run the prompt several times at temperature 0'), text, p('Count its tokens and trim it'), p('Rewrite each instruction in capitals')],
  answer: { key: 'B' },
};

export const kit: KitEntry = {
  name: 'Option',
  states: [
    { label: 'default · letter badge', render: () => <Option letter="A" blocks={text} state="idle" picked={false} onSelect={noop} /> },
    { label: 'pressed', render: () => <Option letter="A" blocks={text} state="idle" picked={false} pressed onSelect={noop} /> },
    { label: 'selected before Check', render: () => <Option letter="B" blocks={text} state="selected" picked onSelect={noop} /> },
    { label: 'the answer', render: () => <Option letter="B" blocks={code} state="correct" picked={false} onSelect={noop} /> },
    { label: 'picked, not right', render: () => <Option letter="C" blocks={p("'unit' is a required property")} state="wrong" picked onSelect={noop} /> },
    { label: 'your pick and the answer', render: () => <Option letter="B" blocks={text} state="correct" picked onSelect={noop} /> },
    { label: 'disabled after Check', render: () => <Option letter="D" blocks={p('Rewrite each instruction in capitals')} state="dimmed" picked={false} onSelect={noop} /> },
    { label: 'list · answering', render: () => <OptionsInput card={card} chosen="B" checked={false} onSelect={noop} /> },
    { label: 'list · checked, wrong pick', render: () => <OptionsInput card={card} chosen="C" checked onSelect={noop} /> },
  ],
};
