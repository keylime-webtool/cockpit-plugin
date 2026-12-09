import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useMarkNotificationRead } from '../useMarkNotificationRead';
import type { NotificationRecord, PaginatedResponse } from '@/types';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const page = (readAt: string | null): PaginatedResponse<NotificationRecord> => ({
  items: [{
    id: 'notification-1',
    keylime_type: 'revocation',
    agent_id: 'agent-1',
    source_channel: 'zeromq',
    event_time: '2026-12-09T10:00:00Z',
    received_at: '2026-12-09T10:00:01Z',
    signature_valid: true,
    dedup_key: 'dedup-1',
    severity: 'critical',
    read_at: readAt,
  }],
  page: 1,
  page_size: 25,
  total_items: 1,
  total_pages: 1,
});

function renderHookWithClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
  return { queryClient, ...renderHook(() => useMarkNotificationRead(), { wrapper }) };
}

beforeEach(() => {
  cockpit.__resetMock();
});

describe('useMarkNotificationRead', () => {
  it('optimistically marks the notification read in every cached notifications query', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications/notification-1/read', envelope(page('2026-12-09T11:00:00Z')));
    const { queryClient, result } = renderHookWithClient();
    queryClient.setQueryData(['notifications', 'list', '', '', ''], page(null));

    result.current.mutate('notification-1');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const cached = queryClient.getQueryData<PaginatedResponse<NotificationRecord>>(['notifications', 'list', '', '', '']);
    expect(cached?.items[0].read_at).toBeTruthy();
  });

  it('rolls the optimistic update back when the request fails', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications/notification-1/read', JSON.stringify({
      success: false,
      error: 'forbidden',
      timestamp: '',
      request_id: '',
    }));
    const { queryClient, result } = renderHookWithClient();
    queryClient.setQueryData(['notifications', 'list', '', '', ''], page(null));

    result.current.mutate('notification-1');

    await waitFor(() => expect(result.current.isError).toBe(true));
    await waitFor(() => {
      const cached = queryClient.getQueryData<PaginatedResponse<NotificationRecord>>(['notifications', 'list', '', '', '']);
      expect(cached?.items[0].read_at).toBeNull();
    });
  });

  it('sends the PUT request to the read endpoint', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications/notification-1/read', envelope(page('2026-12-09T11:00:00Z')));
    const { result } = renderHookWithClient();

    result.current.mutate('notification-1');

    await waitFor(() => {
      const opts = cockpit.__getLastRequestOptions();
      expect(opts.method).toBe('PUT');
      expect(opts.path).toBe('/api/alerts/notifications/notification-1/read');
    });
  });
});
