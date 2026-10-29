import { Blocks } from '../../components/Blocks';
import { CodeWell } from '../../components/CodeWell';
import type { KitEntry } from '../types';

/** linux-L2-04-disk-io-tools-q08: the widest code block in the bank. */
export const IOSTAT = `avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.28    0.00    0.27    0.25    0.00   99.20

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              3.24     73.27     0.01   0.27    0.04    22.61   78.22   3086.23   107.75  57.94    0.10    39.45    0.05  93077.70     0.00   0.00    0.00 1906316.00   51.57    0.11    0.01   0.74


avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    4.15   20.21    0.00   75.65

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 10827.00 144344.00 14432.00  57.14    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7219.00    0.08    1.38  76.40`;

const GO = `func (s *Store) Get(ctx context.Context, id string) (*Item, error) {
	if v, ok := s.cache.Load(id); ok {
		return v.(*Item), nil
	}
	return s.db.Get(ctx, id)
}`;

export const kit: KitEntry = {
  name: 'CodeWell',
  states: [
    { label: 'with a language · fades when it overflows', render: () => <CodeWell code={GO} lang="go" /> },
    { label: 'output that fits', render: () => <CodeWell code={'ok  \tgithub.com/acme/api\t0.412s'} lang="" /> },
    { label: 'output wider than the well · iostat, column count and edge fade', render: () => <CodeWell code={IOSTAT} lang="" /> },
    {
      label: 'plain, inside an option or a step',
      render: () => <Blocks blocks={[{ code: 'kubectl rollout undo deploy/api', lang: 'bash' }]} />,
    },
  ],
};
