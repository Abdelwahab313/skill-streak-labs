import { Blocks } from '../../components/Blocks';
import type { BlankFill } from '../../components/Blank';
import type { KitEntry } from '../types';

const line = [{ code: 'if response.stop_reason == "____":\n    run_tools(response)', lang: 'python' }];
const sentence = [{ p: [{ t: 'Espero que mañana ____ sol.' }] }];
const at = (fill: BlankFill) => () => <Blocks blocks={line} code="well" blank={fill} />;

export const kit: KitEntry = {
  name: 'Blank',
  states: [
    { label: 'empty · expected width only', render: at({ text: '', state: 'filled' }) },
    { label: 'typing', render: at({ text: 'tool_us', state: 'filled' }) },
    { label: 'filled', render: at({ text: 'tool_use', state: 'filled' }) },
    { label: 'right', render: at({ text: 'tool_use', state: 'right' }) },
    { label: 'wrong', render: at({ text: 'tool_call', state: 'wrong' }) },
    { label: 'in a sentence · wrong', render: () => <Blocks blocks={sentence} blank={{ text: 'salga el', state: 'wrong' }} /> },
    { label: 'in a sentence · counted as right', render: () => <Blocks blocks={sentence} blank={{ text: 'salga el', state: 'right' }} /> },
  ],
};
