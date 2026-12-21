import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { alertsApi } from '../alerts';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('alertsApi', () => {
  it('lists alerts with filters and pagination', async () => {
    const page = { items: [], page: 1, page_size: 25, total_items: 0, total_pages: 0 };
    cockpit.__setMockResponse(envelope(page));

    const result = await alertsApi.list({ severity: 'critical', state: 'new', page: 1, per_page: 25 });

    expect(result).toEqual(page);
    expect(cockpit.__getLastGetPath()).toBe('/api/alerts?severity=critical&state=new&page=1&per_page=25');
  });

  it('lists alerts without params', async () => {
    cockpit.__setMockResponse(envelope({ items: [] }));

    await alertsApi.list();

    expect(cockpit.__getLastGetPath()).toBe('/api/alerts');
  });

  it('gets the alert summary', async () => {
    const summary = { critical: 2, warnings: 1, info: 3, active_alerts: 4, active_critical: 1 };
    cockpit.__setMockResponse(envelope(summary));

    const result = await alertsApi.summary();

    expect(result).toEqual(summary);
    expect(cockpit.__getLastGetPath()).toBe('/api/alerts/summary');
  });

  it('gets a single alert', async () => {
    const alert = { id: 'alert-1', severity: 'critical' };
    cockpit.__setMockResponse(envelope(alert));

    const result = await alertsApi.get('alert-1');

    expect(result).toEqual(alert);
    expect(cockpit.__getLastGetPath()).toBe('/api/alerts/alert-1');
  });

  it('acknowledges an alert', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.acknowledge('alert-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/acknowledge');
  });

  it('starts investigating an alert', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.investigate('alert-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/investigate');
    expect(cockpit.__getLastPostBody()).toBe('{}');
  });

  it('starts investigating an alert with an assignee', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.investigate('alert-1', 'jdoe');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/investigate');
    expect(cockpit.__getLastPostBody()).toBe('{"assigned_to":"jdoe"}');
  });

  it('resolves an alert without a resolution note', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.resolve('alert-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/resolve');
    expect(cockpit.__getLastPostBody()).toBeUndefined();
  });

  it('resolves an alert with a resolution note', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.resolve('alert-1', 'rotated certificate');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/resolve');
    expect(cockpit.__getLastPostBody()).toBe('{"resolution":"rotated certificate"}');
  });

  it('dismisses an alert', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.dismiss('alert-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/dismiss');
  });

  it('escalates an alert', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.escalate('alert-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/escalate');
  });

  it('updates the alert thresholds (FR-011)', async () => {
    cockpit.__setMockResponse(envelope(null));

    await alertsApi.updateThresholds({
      attestation_success_rate: 99,
      latency_ceiling_factor: 2,
      cert_expiry_days: 30,
      consecutive_failures: 3,
      consecutive_timeouts: 3,
      revocation_events_24h: 5,
    });

    const opts = cockpit.__getLastRequestOptions();
    expect(opts.method).toBe('PUT');
    expect(opts.path).toBe('/api/alerts/thresholds');
    expect(JSON.parse(opts.body as string)).toEqual({
      attestation_success_rate: 99,
      latency_ceiling_factor: 2,
      cert_expiry_days: 30,
      consecutive_failures: 3,
      consecutive_timeouts: 3,
      revocation_events_24h: 5,
    });
  });
});
