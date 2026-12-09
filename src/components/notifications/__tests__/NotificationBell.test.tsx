import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { NotificationBell } from '../NotificationBell';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const unread = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  keylime_type: 'revocation',
  agent_id: 'agent-1',
  source_channel: 'zeromq',
  event_time: '2026-12-09T10:00:00Z',
  received_at: '2026-12-09T10:00:01Z',
  signature_valid: true,
  dedup_key: `dedup-${id}`,
  severity: 'critical',
  read_at: null,
  ...overrides,
});

function renderBell() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationBell />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  useCockpitAuth.setState({ role: 'viewer', initialized: true });
});

describe('NotificationBell', () => {
  it('shows the unread count in the badge (FR-009)', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1'), unread('n2'), { ...unread('n3'), read_at: '2026-12-09T11:00:00Z' }],
      page: 1, page_size: 50, total_items: 3, total_pages: 1,
    }));

    renderBell();

    const bell = await screen.findByRole('button', { name: '2 unread notifications' });
    expect(bell).toBeInTheDocument();
  });

  it('labels the bell without unread notifications', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [{ ...unread('n1'), read_at: '2026-12-09T11:00:00Z' }],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('opens the panel with the notification list', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1')],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));

    expect(await screen.findByRole('dialog', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByText('1 unread')).toBeInTheDocument();
    expect(screen.getByText('agent-1')).toBeInTheDocument();
  });

  it('hides itself when the notifications query fails', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', 'not json');

    const { container } = renderBell();

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('offers mark-read for operators (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'operator' });
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1')],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));

    expect(await screen.findByRole('button', { name: 'Mark notification n1 as read' })).toBeInTheDocument();
  });

  it('does not offer mark-read for viewers (SR-003)', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1')],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));

    await screen.findByRole('dialog', { name: 'Notifications' });

    expect(screen.queryByRole('button', { name: /Mark notification/ })).toBeNull();
  });

  it('closes the panel on Escape', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1')],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));
    await screen.findByRole('dialog', { name: 'Notifications' });

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull());
  });

  it('closes the panel on outside click', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1')],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));
    await screen.findByRole('dialog', { name: 'Notifications' });

    fireEvent.mouseDown(document.body);

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).toBeNull());
  });

  it('applies the panel filters to the notifications query', async () => {
    cockpit.__setMockRoute('/api/alerts/notifications', envelope({
      items: [unread('n1', { keylime_type: 'comm_error', severity: 'warning' })],
      page: 1, page_size: 50, total_items: 1, total_pages: 1,
    }));

    renderBell();

    fireEvent.click(await screen.findByRole('button', { name: '1 unread notifications' }));
    await screen.findByRole('dialog', { name: 'Notifications' });

    fireEvent.change(screen.getByLabelText('Filter notifications by type'), { target: { value: 'comm_error' } });
    fireEvent.change(screen.getByLabelText('Filter notifications by severity'), { target: { value: 'warning' } });
    fireEvent.change(screen.getByLabelText('Filter notifications by agent'), { target: { value: 'agent-1' } });

    await waitFor(() =>
      expect(cockpit.__getLastGetPath()).toBe(
        '/api/alerts/notifications?agent_id=agent-1&type=comm_error&severity=warning&per_page=50'));
  });
});
