import { AnswerPair } from '../../components/AnswerPair';
import { Blocks } from '../../components/Blocks';
import { TypedInput, blankFill } from '../../components/TypedInput';
import type { KitEntry } from '../types';

const noop = () => {};
const cloze = [
  {
    code: 'message = client.messages.create(\n    model=MODEL,\n    max_tokens=1024,\n    ____="You are a helpful coding assistant specializing in Python.",\n)',
    lang: 'python',
  },
];

function Card({ text, checked, verdict, focused }: { text: string; checked: boolean; verdict?: 'pass' | 'fail'; focused?: boolean }) {
  return (
    <div className="kit-stack">
      <Blocks blocks={cloze} code="well" blank={blankFill(text, checked, verdict)} />
      <TypedInput text={text} checked={checked} verdict={verdict} focused={focused} onType={noop} onSubmit={noop} />
    </div>
  );
}

export const kit: KitEntry = {
  name: 'TypedInput',
  states: [
    { label: 'empty · focused', render: () => <Card text="" checked={false} focused /> },
    { label: 'answering · the blank fills as you type', render: () => <Card text="system" checked={false} focused /> },
    { label: 'checked · right', render: () => <Card text="system" checked verdict="pass" /> },
    { label: 'checked · wrong', render: () => <Card text="system_prompt" checked verdict="fail" /> },
    { label: 'answer pair · typed and accepted side by side', render: () => <AnswerPair typed="system_prompt" accepted="system" /> },
  ],
};
