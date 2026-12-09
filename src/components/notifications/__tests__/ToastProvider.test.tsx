import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import cockpit from 'cockpit';
import { ToastProvider } from '../ToastProvider';
import { useToasts } from '../ToastContext';
import type { NotificationRecord } from '@/types';

const criticalNotification: NotificationRecord = {
  id: 'notification-1',
  keylime_type: 'revocation',
  agent_id: 'agent-1',
  source_channel: 'zeromq',
  event_time: '2026-12-09T10:00:00Z',
  received_at: '2026-12-09T10:00:01Z',
  signature_valid: true,
  dedup_key: 'dedup-1',
  severity: 'critical',
  context: { message: 'quote validation failed' },
};

function ToastTrigger({ notification }: { notification: NotificationRecord }) {
  const { showToast } = useToasts();
  return (
    <button onClick={() => showToast(notification)}>
      Show toast
    </button>
  );
}

describe('ToastProvider', () => {
  it('throws when useToasts is used outside a provider', () => {
    // Silence the expected React error boundary output.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Orphan() {
      useToasts();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/ToastProvider/);
    vi.mocked(console.error).mockRestore();
  });

  it('shows a toast with the notification message and agent (FR-100)', async () => {
    render(
      <ToastProvider>
        <ToastTrigger notification={criticalNotification} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));

    expect(await screen.findByText('quote validation failed')).toBeInTheDocument();
    expect(screen.getByText('Agent agent-1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View notification notification-1 in Alert Center' })).toBeInTheDocument();
  });

  it('navigates to the Alert Center filters when the toast is clicked', async () => {
    const goSpy = vi.spyOn(cockpit.location, 'go');
    render(
      <ToastProvider>
        <ToastTrigger notification={criticalNotification} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));
    fireEvent.click(await screen.findByRole('button', { name: 'View notification notification-1 in Alert Center' }));

    expect(goSpy).toHaveBeenCalledWith(['alerts'], { severity: 'critical' });
    goSpy.mockRestore();
  });

  it('maps comm_error to the agent_unresponsive filter (FR-098)', async () => {
    const goSpy = vi.spyOn(cockpit.location, 'go');
    render(
      <ToastProvider>
        <ToastTrigger notification={{ ...criticalNotification, keylime_type: 'comm_error', severity: 'warning' }} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));
    fireEvent.click(await screen.findByRole('button', { name: 'View notification notification-1 in Alert Center' }));

    expect(goSpy).toHaveBeenCalledWith(['alerts'], { severity: 'warning', type: 'agent_unresponsive' });
    goSpy.mockRestore();
  });

  it('dismisses a toast manually', async () => {
    render(
      <ToastProvider>
        <ToastTrigger notification={criticalNotification} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss notification notification-1' }));

    await waitFor(() => expect(screen.queryByText('quote validation failed')).toBeNull());
  });

  it('auto-dismisses after the 8 second timeout (FR-100)', async () => {
    vi.useFakeTimers();
    try {
      render(
        <ToastProvider>
          <ToastTrigger notification={criticalNotification} />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));
      expect(screen.getByText('quote validation failed')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(8000);
      });

      expect(screen.queryByText('quote validation failed')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
