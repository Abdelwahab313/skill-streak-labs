// 014 FR-057 UI: Report a problem opens a sheet with an optional note of at most 1,000 characters and
// Send; it shows busy, then sent or an error that keeps the note for a retry. Escape and Close close it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/app/copy';
import { ReportSheet } from '../../src/components/ReportSheet';

afterEach(cleanup);

const note = () => screen.getByTestId('report-note') as HTMLTextAreaElement;
const send = () => screen.getByTestId('report-send') as HTMLButtonElement;

describe('ReportSheet (014 FR-057)', () => {
  it('is a labelled modal dialog with an optional note capped at 1,000 characters', () => {
    render(<ReportSheet open onClose={() => {}} onSend={async () => {}} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby') && document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe(t('report.title'));
    expect(note().maxLength).toBe(1000);
    expect(note().placeholder).toBe(t('report.placeholder'));
    expect(send().disabled).toBe(false);
    expect(document.activeElement).toBe(note());
  });

  it('send: busy while the port works, then the thanks line', async () => {
    let finish!: () => void;
    const onSend = vi.fn(() => new Promise<void>((r) => { finish = r; }));
    render(<ReportSheet open onClose={() => {}} onSend={onSend} />);
    fireEvent.change(note(), { target: { value: 'The answer is C on Postgres 17.' } });
    fireEvent.click(send());
    expect(onSend).toHaveBeenCalledWith('The answer is C on Postgres 17.');
    expect(send().getAttribute('aria-busy')).toBe('true');
    await act(async () => finish());
    expect(screen.getByText(t('report.sent'))).toBeTruthy();
    expect(screen.queryByTestId('report-note')).toBeNull();
  });

  it('a failed send shows the error and keeps the note for a retry', async () => {
    const onSend = vi.fn().mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(undefined);
    render(<ReportSheet open onClose={() => {}} onSend={onSend} />);
    fireEvent.change(note(), { target: { value: 'typo' } });
    await act(async () => fireEvent.click(send()));
    expect(screen.getByText(t('report.err'))).toBeTruthy();
    expect(note().value).toBe('typo');
    await act(async () => fireEvent.click(send()));
    expect(onSend).toHaveBeenCalledTimes(2);
    expect(screen.getByText(t('report.sent'))).toBeTruthy();
  });

  it('Escape, the scrim and Close all close it; closed renders nothing', () => {
    const onClose = vi.fn();
    const { rerender } = render(<ReportSheet open onClose={onClose} onSend={async () => {}} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('sheet-scrim'));
    fireEvent.click(screen.getByTestId('sheet-close'));
    expect(onClose).toHaveBeenCalledTimes(3);
    rerender(<ReportSheet open={false} onClose={onClose} onSend={async () => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
