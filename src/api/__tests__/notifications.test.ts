import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { notificationsApi } from '../notifications';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('notificationsApi', () => {
  it('lists notifications with filters and pagination', async () => {
    const page = { items: [], page: 1, page_size: 25, total_items: 0, total_pages: 0 };
    cockpit.__setMockResponse(envelope(page));

    const result = await notificationsApi.list({
      agent_id: 'agent-1',
      type: 'revocation',
      severity: 'critical',
      page: 1,
      per_page: 50,
    });

    expect(result).toEqual(page);
    expect(cockpit.__getLastGetPath()).toBe(
      '/api/alerts/notifications?agent_id=agent-1&type=revocation&severity=critical&page=1&per_page=50',
    );
  });

  it('lists notifications without params', async () => {
    cockpit.__setMockResponse(envelope({ items: [] }));

    await notificationsApi.list();

    expect(cockpit.__getLastGetPath()).toBe('/api/alerts/notifications');
  });

  it('marks a notification as read via PUT', async () => {
    const record = { id: 'notification-1', read_at: '2026-12-09T10:00:00Z' };
    cockpit.__setMockResponse(envelope(record));

    const result = await notificationsApi.markRead('notification-1');

    expect(result).toEqual(record);
    const opts = cockpit.__getLastRequestOptions();
    expect(opts.method).toBe('PUT');
    expect(opts.path).toBe('/api/alerts/notifications/notification-1/read');
  });
});
