import { fireEvent, render, screen } from '@testing-library/react-native';

const empty = { reviews: [], sessions: [], track_events: [] };
jest.mock('../src/db', () => ({
  pendingBatch: jest.fn(() => ({ reviews: [], sessions: [], track_events: [] })),
  wipeLocal: jest.fn(),
}));
jest.mock('../src/auth', () => ({ signOut: jest.fn(async () => {}) }));
jest.mock('../src/sync', () => ({
  syncNow: jest.fn(() => Promise.resolve()),
  deleteAccount: jest.fn(async () => {}),
}));

import { signOut } from '../src/auth';
import { pendingBatch, wipeLocal } from '../src/db';
import { Account } from '../src/screens/Account';
import { deleteAccount, syncNow } from '../src/sync';

async function setup() {
  const props = { onBack: jest.fn(), onSignedOut: jest.fn(), onDeleted: jest.fn() };
  await render(<Account email="ada@example.com" {...props} />);
  return props;
}

beforeEach(() => {
  jest.clearAllMocks();
  (pendingBatch as jest.Mock).mockReturnValue(empty);
});

describe('Account (FR-006, US4)', () => {
  it('shows the email', async () => {
    await setup();
    expect(screen.getByTestId('account-email')).toHaveTextContent('ada@example.com');
  });

  it('sign-out syncs first, then signs out without touching local rows', async () => {
    const { onSignedOut } = await setup();
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(syncNow).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).not.toHaveBeenCalled();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it('reports rows still unsynced and signs out only when asked, keeping them', async () => {
    (pendingBatch as jest.Mock).mockReturnValue({ ...empty, reviews: [{}, {}], sessions: [{}] });
    const { onSignedOut } = await setup();
    await fireEvent.press(screen.getByTestId('sign-out'));
    expect(screen.getByTestId('unsynced')).toHaveTextContent(/^3 changes are not backed up yet/);
    expect(signOut).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('sign-out-anyway'));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).not.toHaveBeenCalled();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it('delete needs both confirms, then deletes the account, signs out and wipes the phone', async () => {
    const { onDeleted } = await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(deleteAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(wipeLocal).toHaveBeenCalledTimes(1);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('cancel after the first delete step changes nothing', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-cancel'));
    expect(screen.getByTestId('delete-account')).toBeTruthy();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('a failed DELETE /v1/me leaves local data and shows an error', async () => {
    (deleteAccount as jest.Mock).mockRejectedValueOnce(new Error('502'));
    const { onDeleted } = await setup();
    await fireEvent.press(screen.getByTestId('delete-account'));
    await fireEvent.press(screen.getByTestId('delete-account-confirm'));
    expect(wipeLocal).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(screen.getByTestId('account-error')).toBeTruthy();
  });
});
