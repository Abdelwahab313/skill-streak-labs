import type { Block, Card } from 'core';
import { Explanation } from '../../components/Explanation';
import { Reveal } from '../../components/Reveal';
import type { KitEntry } from '../types';

const p = (t: string): Block[] => [{ p: [{ t }] }];
const send = async () => {};
const card: Card = {
  id: 'kit-explanation', track: 'agentic-engineering', level: 'L2', lesson: 3, q: 6, format: 'predict-output', input: 'options',
  stem: p('stem'),
  options: [p('No output'), p('Additional properties are not allowed'), p("'unit' is a required property"), p("'units' is not one of the enum")],
  answer: { key: 'B' },
  why: [{ p: [{ c: 'additionalProperties: false' }, { t: ' rejects any key not declared in ' }, { c: 'properties' }, { t: ', so the typo surfaces as one explicit error. ' }, { c: 'unit' }, { t: ' is not in ' }, { c: 'required' }, { t: ', so its absence is not an error. Without the flag the call would pass silently and run with the default unit, which is the bug you actually want to catch.' }] }],
  whyNot: [{ ul: [
    [{ t: "A) Ignoring unknown keys is JSON Schema's default, which this schema turned off." }],
    [{ t: 'C) Only ' }, { c: 'location' }, { t: ' is required; an optional field may be absent.' }],
    [{ t: 'D) ' }, { c: 'enum' }, { t: ' applies to the declared ' }, { c: 'unit' }, { t: ' property, not to an undeclared key.' }],
  ] }],
  handle: p('A closed schema turns a silent typo into a loud error.'),
  deeper: p('Flip additionalProperties to true and predict the output again.'),
  deeperKind: 'probe',
};
const bare: Card = { ...card, id: 'kit-explanation-bare', handle: undefined, deeper: undefined };

export const kit: KitEntry = {
  name: 'Explanation',
  states: [
    { label: 'collapsed · wrong pick first', render: () => <Explanation card={card} pick="C" onSendReport={send} /> },
    { label: 'collapsed · right', render: () => <Explanation card={card} pick="B" onSendReport={send} /> },
    { label: 'open · every section, footer', render: () => <Explanation card={card} pick="C" defaultOpen onSendReport={send} /> },
    { label: 'open · a missing section', render: () => <Explanation card={bare} pick="B" defaultOpen onSendReport={send} /> },
    { label: 'verdict block · Not quite', render: () => <Reveal card={card} verdict="fail" response="C" onSendReport={send} /> },
    { label: 'verdict block · Right', render: () => <Reveal card={card} verdict="pass" response="B" onSendReport={send} /> },
  ],
};
