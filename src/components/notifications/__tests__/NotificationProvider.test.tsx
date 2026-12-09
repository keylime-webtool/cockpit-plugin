import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { NotificationProvider } from '../NotificationProvider';
import { ToastProvider } from '../ToastProvider';
import { useCockpitAuth } from '@/store/cockpitAuth';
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

/** The backend contract: a single /ws/events endpoint with ?channel=. */
const EXPECTED_WS_PATH = '/ws/events?channel=notifications';

function notificationsChannel() {
  return cockpit.__getChannels().find(
    (channel) => (channel.__options as { path?: string } | undefined)?.path === EXPECTED_WS_PATH,
  );
}

function renderProvider(queryClient: QueryClient) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <NotificationProvider>
          <span>content</span>
        </NotificationProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  useCockpitAuth.setState({ initialized: true });
});

describe('NotificationProvider', () => {
  it('renders its children', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderProvider(queryClient);

    expect(document.body.textContent).toContain('content');
  });

  it('subscribes to the backend notifications channel contract', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderProvider(queryClient);

    const channel = notificationsChannel();
    expect(channel).toBeDefined();
    expect((channel!.__options as { payload?: string }).payload).toBe('websocket-stream1');
  });

  it('does not subscribe before the session is initialized', () => {
    useCockpitAuth.setState({ initialized: false });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderProvider(queryClient);

    expect(notificationsChannel()).toBeUndefined();
  });

  it('invalidates the notifications queries on notification.created (FR-100)', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderProvider(queryClient);

    const channel = notificationsChannel()!;
    channel.__emit('message', undefined, JSON.stringify({
      type: 'notification.created',
      data: { ...criticalNotification, severity: 'info' },
    }));

    await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['notifications'] }));
  });

  it('shows a toast for critical notifications (FR-100)', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderProvider(queryClient);

    notificationsChannel()!.__emit('message', undefined, JSON.stringify({
      type: 'notification.created',
      data: criticalNotification,
    }));

    await waitFor(() => expect(document.body.textContent).toContain('quote validation failed'));
  });

  it('coalesces duplicate toasts within the dedup window', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderProvider(queryClient);

    const frame = JSON.stringify({ type: 'notification.created', data: criticalNotification });
    notificationsChannel()!.__emit('message', undefined, frame);
    notificationsChannel()!.__emit('message', undefined, frame);

    await waitFor(() => expect(document.body.textContent).toContain('quote validation failed'));
    expect(document.querySelectorAll('.pf-v6-c-alert')).toHaveLength(1);
  });

  it('ignores frames that are not notification.created events', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    renderProvider(queryClient);

    notificationsChannel()!.__emit('message', undefined, JSON.stringify({ type: 'agent.updated', data: { id: 'agent-1' } }));

    await waitFor(() => expect(document.body.textContent).toContain('content'));
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
