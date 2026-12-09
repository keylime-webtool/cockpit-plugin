import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { NotificationList } from '../NotificationList';
import type { NotificationRecord } from '@/types';

const notification = (overrides: Partial<NotificationRecord>): NotificationRecord => ({
  id: 'notification-1',
  keylime_type: 'revocation',
  agent_id: 'agent-1',
  event_id: 'event-42',
  source_channel: 'zeromq',
  event_time: '2026-12-09T10:00:00Z',
  received_at: '2026-12-09T10:00:01Z',
  signature_valid: true,
  dedup_key: 'dedup-1',
  severity: 'critical',
  context: { message: 'quote validation failed' },
  ...overrides,
});

function renderList(props: {
  notifications: NotificationRecord[];
  onMarkRead?: (n: NotificationRecord) => void;
}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationList {...props} />
    </QueryClientProvider>,
  );
}

describe('NotificationList', () => {
  it('shows the empty state when there are no notifications', () => {
    renderList({ notifications: [] });

    expect(screen.getByText('No new notifications')).toBeInTheDocument();
  });

  it('renders one row per notification with type, message, and agent', () => {
    renderList({
      notifications: [
        notification({}),
        notification({ id: 'notification-2', agent_id: 'agent-2', event_id: undefined }),
      ],
    });

    expect(screen.getAllByText('Revocation')).toHaveLength(2);
    expect(screen.getAllByText('quote validation failed')).toHaveLength(2);
    expect(screen.getByText('agent-1')).toBeInTheDocument();
    expect(screen.getByText('agent-2')).toBeInTheDocument();
    expect(screen.getByText('event-42')).toBeInTheDocument();
  });

  it('renders rows as plain content when mark-read is not allowed', () => {
    renderList({ notifications: [notification({})] });

    expect(screen.queryByRole('button', { name: /Mark notification/ })).toBeNull();
  });

  it('marks a notification as read on click when the handler is provided', () => {
    const onMarkRead = vi.fn();
    renderList({ notifications: [notification({})], onMarkRead });

    fireEvent.click(screen.getByRole('button', { name: 'Mark notification notification-1 as read' }));

    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: 'notification-1' }));
  });

  it('marks a notification as read with the keyboard', () => {
    const onMarkRead = vi.fn();
    renderList({ notifications: [notification({})], onMarkRead });

    fireEvent.keyDown(
      screen.getByRole('button', { name: 'Mark notification notification-1 as read' }),
      { key: 'Enter' },
    );

    expect(onMarkRead).toHaveBeenCalledWith(expect.objectContaining({ id: 'notification-1' }));
  });

  it('navigates to the agent detail from the agent link', () => {
    const goSpy = vi.spyOn(cockpit.location, 'go');
    renderList({ notifications: [notification({})] });

    fireEvent.click(screen.getByText('agent-1'));

    expect(goSpy).toHaveBeenCalledWith(['agents', 'agent-1']);
    goSpy.mockRestore();
  });

  it('does not offer mark-read for already-read notifications', () => {
    renderList({
      notifications: [notification({ read_at: '2026-12-09T11:00:00Z' })],
      onMarkRead: () => {},
    });

    expect(screen.queryByRole('button', { name: /Mark notification/ })).toBeNull();
  });
});
