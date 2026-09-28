import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('../src/db', () => ({
  localSummary: jest.fn(() => ({ daysDone: 2, activeTracks: ['rust'] })),
  markAllUnsynced: jest.fn(),
  setKv: jest.fn(),
}));
jest.mock('../src/sync', () => ({
  deleteData: jest.fn(async () => {}),
  restore: jest.fn(async () => {}),
  syncNow: jest.fn(() => Promise.resolve()),
}));

import { markAllUnsynced, setKv } from '../src/db';
import { KeepWhich } from '../src/screens/KeepWhich';
import { deleteData, restore, syncNow } from '../src/sync';

const me = { learner_id: 'learner-9', summary: { days_done: 14, active_tracks: ['go', 'linux'] } };

async function setup() {
  const onDone = jest.fn();
  await render(<KeepWhich me={me} onDone={onDone} />);
  return onDone;
}

beforeEach(() => jest.clearAllMocks());

describe('KeepWhich (FR-012, US3 AS3)', () => {
  it('shows both summaries and changes nothing before a choice', async () => {
    const onDone = await setup();
    expect(screen.getByTestId('keep-phone')).toHaveTextContent(/2 days done.*rust/);
    expect(screen.getByTestId('keep-account')).toHaveTextContent(/14 days done.*go, linux/);
    for (const fn of [deleteData, restore, syncNow, markAllUnsynced, setKv, onDone]) expect(fn).not.toHaveBeenCalled();
  });

  it('this phone: deletes the account data, re-queues every local row, then syncs; no restore', async () => {
    const onDone = await setup();
    await fireEvent.press(screen.getByTestId('keep-phone'));
    expect(deleteData).toHaveBeenCalledTimes(1);
    expect(markAllUnsynced).toHaveBeenCalledTimes(1);
    expect(setKv).toHaveBeenCalledWith('learner_id', 'learner-9');
    expect(syncNow).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith('phone');
  });

  it('the account: restores it; nothing deleted or re-queued', async () => {
    const onDone = await setup();
    await fireEvent.press(screen.getByTestId('keep-account'));
    expect(restore).toHaveBeenCalledWith('learner-9');
    expect(deleteData).not.toHaveBeenCalled();
    expect(markAllUnsynced).not.toHaveBeenCalled();
    expect(syncNow).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith('account');
  });

  it('a failed delete leaves the phone untouched and shows an error', async () => {
    (deleteData as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const onDone = await setup();
    await fireEvent.press(screen.getByTestId('keep-phone'));
    expect(markAllUnsynced).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByTestId('keep-error')).toBeTruthy();
  });
});
