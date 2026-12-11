const React = window.React;
export const S = window.SkillStreak;
export const mount = el => window.ReactDOM.createRoot(document.getElementById('root')).render(el);
export const c = t => <code>{t}</code>;

export const TRACKS = [
  { id: 'agentic', name: 'Agentic engineering', mono: 'AE', goal: 'Learn', met: 64, total: 371, due: 5, recall: 2,
    domains: [{ id: 'prompt', name: 'Prompt structure', met: 22, total: 48 }, { id: 'context', name: 'Context window', met: 17, total: 52 }, { id: 'tools', name: 'Tool calling', met: 19, total: 96 }, { id: 'evals', name: 'Evals', met: 6, total: 175 }] },
  { id: 'kubernetes', name: 'Kubernetes', mono: 'K8', goal: 'Polish', met: 212, total: 388, due: 4, recall: 4,
    domains: [{ id: 'net', name: 'Networking', met: 48, total: 71 }, { id: 'sched', name: 'Scheduling', met: 39, total: 64 }, { id: 'storage', name: 'Storage', met: 22, total: 58 }, { id: 'sec', name: 'Security', met: 31, total: 66 }, { id: 'work', name: 'Workloads', met: 72, total: 129 }] },
  { id: 'postgres', name: 'Postgres', mono: 'PG', goal: 'Refresh', met: 37, total: 361, due: 0, recall: 3,
    domains: [{ id: 'idx', name: 'Indexes', met: 14, total: 82 }, { id: 'tx', name: 'Transactions', met: 9, total: 77 }, { id: 'plan', name: 'Query planning', met: 8, total: 103 }, { id: 'repl', name: 'Replication', met: 6, total: 99 }] },
];
export const MORE = [{ id: 'go', name: 'Go', mono: 'GO', total: 402 }, { id: 'linux', name: 'Linux', mono: 'LX', total: 417 }, { id: 'rust', name: 'Rust', mono: 'RS', total: 349 }];

// Real cards from the question bank (apps/web/src/kit/screens/appendixA.json).
export const CARD_CONTRACT = {
  id: 'agentic-engineering-L1-01-prompt-structure-basics-q06', track: 'Agentic engineering', format: 'Debug the snippet', level: 'L1', isNew: true, xp: 2,
  stem: 'This prompt answers questions about a 40,000-token contract, and answer quality is poor on multi-clause questions. What change does the guide recommend first?',
  label: 'python',
  code: 'prompt = f"""Answer the question using the contract below.\nQuestion: {question}\nCite the clause numbers you rely on.\n\n<contract>\n{contract_text}\n</contract>"""',
  options: [
    { letter: 'A', body: 'Split the contract into 40 requests of 1,000 tokens each and concatenate the 40 answers at the end' },
    { letter: 'B', right: true, body: 'Move the question and instructions to the end, after the contract, so longform data sits at the top' },
    { letter: 'C', body: 'Repeat the question every 5,000 tokens inside the contract so it is never far from any clause' },
    { letter: 'D', body: 'Remove the XML tags, because tags around long documents cost tokens that could hold more contract' },
  ],
  why: 'For inputs of roughly 20k+ tokens the guide says to place long documents near the top and put the query, instructions, and examples after them; the guide notes that queries at the end can improve response quality by up to 30 percent in tests, especially with complex, multidocument inputs.',
  whyNot: { A: 'Independent chunks lose cross-clause context, so multi-clause questions get worse, and merging 40 partial answers is its own problem.', C: 'Interleaving the question into the data corrupts the document the model must quote from.', D: 'Tags help the model separate document from instructions; their token cost is negligible.' },
};
export const CARD_SCHEMA = {
  id: 'agentic-engineering-L2-01-tool-schema-design-q02', track: 'Agentic engineering', format: 'Predict the output', level: 'L2', isNew: false, xp: 3,
  stem: <>The model sent {c('units')} instead of {c('unit')}. What does the validator report? ({c('jsonschema')} 4.26, Python 3.12)</>,
  label: 'python', numbered: true, marks: [9],
  code: 'from jsonschema import Draft202012Validator\nschema = {\n    "type": "object",\n    "properties": {\n        "location": {"type": "string"},\n        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},\n    },\n    "required": ["location"],\n    "additionalProperties": False,\n}\nfor err in Draft202012Validator(schema).iter_errors({"location": "Oslo", "units": "celsius"}):\n    print(err.message)',
  options: [
    { letter: 'A', body: 'No output: unknown keys are ignored, so the instance is valid as sent' },
    { letter: 'B', right: true, body: c("Additional properties are not allowed ('units' was unexpected)") },
    { letter: 'C', body: c("'unit' is a required property") },
    { letter: 'D', body: c("'units' is not one of ['celsius', 'fahrenheit']") },
  ],
  why: <>{c('additionalProperties: false')} rejects any key not declared in {c('properties')}, so the typo surfaces as one explicit error. {c('unit')} is not in {c('required')}, so its absence is not an error.</>,
  whyNot: { A: "Ignoring unknown keys is JSON Schema's default, which this schema turned off.", C: <>Only {c('location')} is required; an optional field may be absent.</>, D: <>{c('enum')} applies to the declared {c('unit')} property, not to an undeclared key.</> },
};
// A specimen, not a bank card: pick-several over a diff is a format this edition proposes.
export const DIFF = [
  { kind: 'hunk', text: '@@ -8,11 +8,12 @@ export async function fetchWithRetry(url, opts = {}) {' },
  { kind: 'ctx', old: 8, new: 8, text: '  for (let attempt = 0; attempt < 3; attempt++) {' },
  { kind: 'ctx', old: 9, new: 9, text: '    try {' },
  { kind: 'del', old: 10, text: '      const res = await fetch(url, opts);' },
  { kind: 'add', new: 10, text: "      const res = await fetch(url, { ...opts, method: 'POST' });" },
  { kind: 'ctx', old: 11, new: 11, text: '      if (res.ok) return res;' },
  { kind: 'del', old: 12, text: '      if (res.status < 500) return res;' },
  { kind: 'ctx', old: 13, new: 12, text: '    } catch (err) {' },
  { kind: 'del', old: 14, text: '      if (attempt === 2) throw err;' },
  { kind: 'add', new: 13, text: "      console.warn('retrying', err.message);" },
  { kind: 'ctx', old: 15, new: 14, text: '    }' },
  { kind: 'del', old: 16, text: '    await sleep(200 * 2 ** attempt);' },
  { kind: 'add', new: 15, text: '    await sleep(200);' },
  { kind: 'ctx', old: 17, new: 16, text: '  }' },
  { kind: 'add', new: 17, text: '  return null;' },
  { kind: 'ctx', old: 18, new: 18, text: '}' },
];
export const CARD_REVIEW = {
  id: 'specimen', track: 'Practice', format: 'PR review', level: 'Node.js', isNew: true, xp: 4, multi: true,
  stem: 'A teammate "simplified" the retry helper. Which problems does this change introduce?',
  file: 'src/http/fetchWithRetry.js', diff: DIFF,
  options: [
    { letter: 'A', right: true, body: 'Every call becomes a POST, so a retry can repeat a write that already went through' },
    { letter: 'B', right: true, body: 'A 4xx response is now retried, although trying again cannot fix it' },
    { letter: 'C', body: 'The loop now runs four times instead of three' },
    { letter: 'D', right: true, body: <>After the last failure the caller gets {c('null')} instead of the error</> },
  ],
  why: <>Three lines changed behaviour: the forced {c('POST')}, the dropped early return for responses under 500, and the {c('catch')} that no longer rethrows on the last attempt. The fixed 200 ms delay also removes the backoff.</>,
  whyNot: { C: <>The bound is still {c('attempt < 3')}; only the delay changed.</> },
};
export const STANDING = [
  { rank: 1, name: 'Nour Haddad', sub: 'Kubernetes, Go', right: '94%', xp: 412, move: 0 },
  { rank: 2, name: 'Tomás Rivera', sub: 'Rust', right: '88%', xp: 371, move: 2 },
  { rank: 3, name: 'Aiko Tanaka', sub: 'Postgres, System design', right: '91%', xp: 356, move: -1 },
  { rank: 8, name: 'Mona Adel', sub: 'Agentic engineering, Kubernetes', right: '83%', xp: 187, move: 3, me: true, gapBefore: true },
  { rank: 9, name: 'Lukas Brandt', sub: 'Linux', right: '79%', xp: 181, move: -1 },
];
export const RUNS = [
  { when: 'Today', right: 10, total: 12, time: '4m 12s', today: true },
  { when: 'Tue 8 Dec', right: 9, total: 12, time: '5m 03s' },
  { when: 'Mon 7 Dec', right: 11, total: 12, time: '4m 40s' },
  { when: 'Sat 5 Dec', right: 7, total: 11, time: '6m 18s' },
  { when: 'Fri 4 Dec', right: 8, total: 12, time: '5m 51s' },
];

export const CARD_TYPED = {
  id: 'agentic-engineering-L1-03-tool-calling-basics-q03', track: 'Agentic engineering', format: 'Fill the blank', level: 'L1', isNew: true, xp: 2, input: 'typed', accepted: ['tool_use'],
  stem: <>Fill the blank with the {c('stop_reason')} value that means "the model wants you to run one or more client tools".</>,
  label: 'python', code: 'if response.stop_reason == "____":\n    results = [run_tool(b) for b in response.content if b.type == "tool_use"]',
  why: <>When the model calls client tools, the response has {c('stop_reason: "tool_use"')} and one or more {c('tool_use')} content blocks. Other values ({c('end_turn')}, {c('max_tokens')}, {c('stop_sequence')}, {c('refusal')}) mean there is nothing for your code to execute this turn.</>,
};
export const CARD_REVEAL = {
  id: 'aws-cloud-L1-02-global-infrastructure-q09', track: 'AWS', format: 'Recall the command', level: 'L1', isNew: false, xp: 2, input: 'reveal', answer: 'aws ec2 describe-regions',
  stem: 'Which AWS CLI command lists the Regions that are enabled for your account?',
  why: <>{c('describe-regions')} returns the Regions enabled for the calling account; the {c('--all-regions')} flag widens it to every Region including opt-in Regions not yet enabled.</>,
};
export const CARD_ORDER = {
  id: 'agentic-engineering-L1-01-prompt-structure-basics-q10', track: 'Agentic engineering', format: 'Order the steps', level: 'L1', isNew: true, xp: 3, input: 'order', correct: [1, 3, 0, 2],
  stem: 'Put these steps for starting a new prompt-engineering task in the order the prompt-engineering overview prescribes.',
  steps: ['Write a first draft prompt', 'Define the success criteria for the use case', 'Iterate on the prompt, measuring each change against the tests', 'Build a way to test outputs empirically against those criteria'],
  why: 'The overview assumes three things before any prompt engineering: clear success criteria, a way to test against them empirically, and a first draft. Without the first two, "improving" a prompt is guesswork, because there is nothing to measure a change against.',
};
export const LAUNCH = ['Agentic engineering', 'AI fundamentals', 'Algorithms', 'AWS', 'Data-intensive systems', 'Go', 'Kubernetes', 'Linux', 'NestJS', 'Postgres', 'Rust', 'System design'];
export const STANDING_FULL = [
  { rank: 1, name: 'Nour Haddad', sub: 'Kubernetes, Go', right: '94%', xp: 412 },
  { rank: 2, name: 'Tomás Rivera', sub: 'Rust', right: '88%', xp: 371, move: 2 },
  { rank: 3, name: 'Aiko Tanaka', sub: 'Postgres, System design', right: '91%', xp: 356, move: -1 },
  { rank: 6, name: 'Priya Nair', sub: 'AWS, Linux', right: '86%', xp: 203, move: 1, gapBefore: true },
  { rank: 7, name: 'Jonas Weber', sub: 'Go', right: '81%', xp: 194 },
  { rank: 8, name: 'Mona Adel', sub: 'Agentic engineering, Kubernetes', right: '83%', xp: 187, move: 3, me: true },
  { rank: 9, name: 'Lukas Brandt', sub: 'Linux', right: '79%', xp: 181, move: -1 },
  { rank: 10, name: 'Sara Lind', sub: 'NestJS, Postgres', right: '90%', xp: 164, move: -2 },
];

// state: { value, text, revealed, placed, verdict, overruled }
export const blank = () => ({ value: null, text: '', revealed: false, placed: [] });
export function ready(card, st) {
  if (card.input === 'typed') return st.text.trim() !== '';
  if (card.input === 'order') return st.placed.length === card.steps.length;
  if (card.input === 'reveal') return false;
  return card.multi ? (st.value || []).length > 0 : !!st.value;
}
export function grade(card, st) {
  if (card.input === 'typed') return card.accepted.includes(st.text.trim()) ? 'pass' : 'fail';
  if (card.input === 'order') return st.placed.every((x, i) => x === card.correct[i]) ? 'pass' : 'fail';
  if (card.input === 'reveal') return st.verdict;
  const right = card.options.filter(o => o.right).map(o => o.letter);
  if (!card.multi) return st.value === right[0] ? 'pass' : 'fail';
  const v = st.value || [], hit = v.filter(l => right.includes(l)).length, wrong = v.length - hit;
  return hit === right.length && !wrong ? 'pass' : hit ? 'partial' : 'fail';
}
export function Card({ card, st, set, checked, onSubmit }) {
  const { CardMeta, CodeWell, DiffWell, OptionList, TypedInput, RevealInput, OrderSlots } = S;
  const fill = card.input === 'typed' ? { text: st.text, state: checked ? (grade(card, st) === 'pass' || st.overruled ? 'right' : 'wrong') : 'filled' } : undefined;
  return (
    <div className="card">
      <div className="card-prompt">
        <CardMeta track={card.track} format={card.format} isNew={card.isNew} level={card.level} />
        <h1 className="t-prompt">{card.stem}</h1>
      </div>
      {card.diff ? <DiffWell file={card.file} lines={card.diff} /> : card.code ? <CodeWell label={card.label} code={card.code} numbered={card.numbered} marks={card.marks} fill={fill} /> : null}
      {card.input === 'typed' ? <TypedInput text={st.text} checked={checked} verdict={checked ? (st.overruled ? 'pass' : grade(card, st)) : undefined} onType={text => set({ ...st, text })} onSubmit={onSubmit} />
        : card.input === 'reveal' ? (!checked && <RevealInput answer={card.answer} revealed={st.revealed} onReveal={() => set({ ...st, revealed: true })} onSelfGrade={v => set({ ...st, verdict: v === 'pass' ? 'pass' : 'selfFail', checked: true })} />)
        : card.input === 'order' ? <OrderSlots steps={card.steps} placed={st.placed} correct={card.correct} checked={checked} onPlace={i => set({ ...st, placed: [...st.placed, i] })} onUnplace={i => set({ ...st, placed: st.placed.filter(x => x !== i) })} onUndo={() => set({ ...st, placed: st.placed.slice(0, -1) })} />
        : <OptionList options={card.options} multi={card.multi} value={st.value} onChange={value => set({ ...st, value })} checked={checked} />}
    </div>
  );
}
export function Checked({ card, st }) {
  const { VerdictPanel, Explanation, AnswerPair } = S;
  let kind = grade(card, st); if (st.overruled) kind = 'overruled';
  const right = card.options ? card.options.filter(o => o.right).map(o => o.letter) : [];
  const picks = card.options ? (card.multi ? st.value || [] : [st.value]) : [];
  const whyNot = Object.entries(card.whyNot || {}).map(([letter, body]) => ({ letter, mine: picks.includes(letter), body: <p>{body}</p> }));
  const hit = picks.filter(l => right.includes(l)).length;
  const note = kind === 'partial' ? `${hit} of ${right.length} found. A card counts as right only when every pick is right.` : kind === 'selfFail' ? 'No harm done. It comes back sooner, so it sticks.' : kind === 'overruled' ? `An editor will check "${st.text}" and may add it to the accepted answers for everyone.` : undefined;
  return (
    <VerdictPanel kind={kind} answer={right.length ? right.join(', ') : undefined} earned={kind === 'pass' || kind === 'overruled' ? card.xp : 1} note={note}>
      {card.input === 'typed' && (kind === 'fail' || kind === 'overruled') && <AnswerPair typed={st.text} accepted={card.accepted[0]} />}
      <Explanation why={<p>{card.why}</p>} whyNot={whyNot} onReport={() => {}} />
    </VerdictPanel>
  );
}
