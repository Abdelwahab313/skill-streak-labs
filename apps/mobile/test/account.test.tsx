import { fireEvent, render, screen } from '@testing-library/react-native';

const empty = { reviews: [], sessions: [], track_events: [] };
jest.mock('../src/db', () => ({
  pendingBatch: jest.fn(() => ({ reviews: [], sessions: [], track_events: [] })),
  unsyncedCount: jest.fn(() => 0),
  wipeLocal: jest.fn(),
  // 005
  pendingInstallBatch: jest.fn(() => ({ days: [], signals: [] })),
  markInstallSynced: jest.fn(),
  uncapturedDoneDays: jest.fn(() => []),
  markCaptured: jest.fn(),
  recordFakeDoorTap: jest.fn(),
  recordInvite: jest.fn(),
  recordWorkDomain: jest.fn(),
  // 006 FR-012: the work-email row reads kv.work_domain; sign-out must never write kv (SC-009).
  getKv: jest.fn(() => null),
  setKv: jest.fn(),
}));
jest.mock('../src/auth', () => ({ signOut: jest.fn(async () => {}) }));
jest.mock('../src/sync', () => ({
  syncNow: jest.fn(() => Promise.resolve()),
  deleteAccount: jest.fn(async () => {}),
}));
jest.mock('../src/analytics', () => ({
  captureDayDone: jest.fn(),
  captureInstallLinked: jest.fn(),
  flushAnalytics: jest.fn(async () => {}),
  dropQueuedEvents: jest.fn(),
}));

import { dropQueuedEvents, flushAnalytics } from '../src/analytics';
import { signOut } from '../src/auth';
import { getKv, pendingBatch, setKv, unsyncedCount, wipeLocal } from '../src/db';
import { Account } from '../src/screens/Account';
import { deleteAccount, syncNow } from '../src/sync';

async function setup() {
  const props = { onBack: jest.fn(), onSignedOut: jest.fn(), onDeleted: jest.fn(), onWorkEmail: jest.fn() };
  const view = await render(<Account email="ada@example.com" {...props} />);
  return { ...props, view };
}

/** The deletion steps in the order they ran (FR-028: flush, delete, drop, sign out, wipe). */
let order: string[];

beforeEach(() => {
  jest.clearAllMocks();
  (pendingBatch as jest.Mock).mockReturnValue(empty);
  (unsyncedCount as jest.Mock).mockReturnValue(0);
  order = [];
  (flushAnalytics as jest.Mock).mockImplementation(async () => void order.push('flush'));
  (deleteAccount as jest.Mock).mockImplementation(async () => void order.push('delete'));
  (dropQueuedEvents as jest.Mock).mockImplementation(() => void order.push('drop'));
  (signOut as jest.Mock).mockImplementation(async () => void order.push('signOut'));
  (wipeLocal as jest.Mock).mockImplementation(() => void order.push('wipeLocal'));
});

describe('Account (FR-006, US4)', () => {
  it('shows the email', async () => {
    await setup();
    expect(screen.getByTestId('account-email')).toHaveTextContent('ada@example.com');
  });

  it('shows the work-email row as none, then the stored domain, and opens the flow on press (006 FR-012)', async () => {
    const { onWorkEmail, view } = await setup();
    expect(screen.getByTestId('account-work')).toHaveTextContent(/none$/);
    await fireEvent.press(screen.getByTestId('account-work'));
    expect(onWorkEmail).toHaveBeenCalledTimes(1);
    (getKv as jest.Mock).mockImplementation((key: string) => (key === 'work_domain' ? 'acme.example' : null));
    await view.unmount();
    await setup();
    expect(screen.getByTestId('account-work')).toHaveTextContent(/acme\.example$/);
    expect(screen.getByTestId('account-work')).not.toHaveTextContent(/none/);
  });

  it('sign-out syncs first, then signs out without touching local rows', async () => {
    const { onSignedOut } = await setup();
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(syncNow).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).not.toHaveBeenCalled();
    // 006 SC-009: sign-out leaves every kv key and payer_signal row in place.
    expect(setKv).not.toHaveBeenCalled();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it('reports rows still unsynced and signs out only when asked, keeping them', async () => {
    (unsyncedCount as jest.Mock).mockReturnValue(3);
    const { onSignedOut } = await setup();
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(screen.getByTestId('unsynced')).toHaveTextContent(/^3 changes are not backed up yet/);
    expect(signOut).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('sign-out-anyway'));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).not.toHaveBeenCalled();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it('delete needs both confirms, then flushes events, deletes the account, drops the queue, signs out and wipes the phone, in that order (005 FR-028)', async () => {
    const { onDeleted } = await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(flushAnalytics).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(order).toEqual(['flush', 'delete', 'drop', 'signOut', 'wipeLocal']);
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('a flush that rejects does not stop the deletion (005 FR-019)', async () => {
    (flushAnalytics as jest.Mock).mockRejectedValueOnce(new Error('posthog down'));
    const { onDeleted } = await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(order).toEqual(['delete', 'drop', 'signOut', 'wipeLocal']);
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('account-error')).toBeNull();
  });

  it('cancel after the first delete step changes nothing', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-cancel'));
    expect(screen.getByTestId('delete-account')).toBeTruthy();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('a failed DELETE /v1/me leaves local data and the event queue, and shows an error', async () => {
    (deleteAccount as jest.Mock).mockRejectedValueOnce(new Error('502'));
    const { onDeleted } = await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(order).toEqual(['flush']);
    expect(dropQueuedEvents).not.toHaveBeenCalled();
    expect(wipeLocal).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(screen.getByTestId('account-error')).toBeTruthy();
  });
});
