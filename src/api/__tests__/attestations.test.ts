import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { attestationsApi } from '../attestations';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('attestationsApi', () => {
  it('gets the summary for a range', async () => {
    const summary = { total_successful: 90, total_failed: 7, total_timed_out: 3 };
    cockpit.__setMockResponse(envelope(summary));

    const result = await attestationsApi.summary('30d');

    expect(result).toEqual(summary);
    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/summary?range=30d');
  });

  it('gets the summary without a range', async () => {
    cockpit.__setMockResponse(envelope({}));

    await attestationsApi.summary();

    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/summary');
  });

  it('gets the timeline for a range', async () => {
    const timeline = [{ hour: '2026-12-01T10:00:00Z', successful: 5, failed: 1, timed_out: 0 }];
    cockpit.__setMockResponse(envelope(timeline));

    const result = await attestationsApi.timeline('24h');

    expect(result).toEqual(timeline);
    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/timeline?range=24h');
  });

  it('gets one page of the unified failure list (FR-112/FR-114)', async () => {
    const failures = {
      items: [
        {
          agent_id: 'agent-1',
          detail: 'quote validation failed',
          failure_type: 'quote_invalid',
          severity: 'critical',
          timestamp: '2026-12-01T10:00:00Z',
        },
      ],
      page: 1,
      page_size: 5,
      total_items: 1,
      total_pages: 1,
    };
    cockpit.__setMockResponse(envelope(failures));

    const result = await attestationsApi.failures('7d');

    expect(result).toEqual(failures);
    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=7d');
  });

  it('sends page, page_size, and result params for the failure list (FR-110/FR-112)', async () => {
    cockpit.__setMockResponse(envelope({ items: [], page: 2, page_size: 10, total_items: 0, total_pages: 0 }));

    await attestationsApi.failures('24h', { page: 2, page_size: 10, result: 'failed' });

    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=2&page_size=10&result=failed');
  });

  it('gets incidents for a range', async () => {
    const incidents = [{ id: 'incident-1', affected_agents: ['agent-1'], failure_type: 'timeout' }];
    cockpit.__setMockResponse(envelope(incidents));

    const result = await attestationsApi.incidents('7d');

    expect(result).toEqual(incidents);
    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/incidents?range=7d');
  });

  it('rolls back the policy for an incident', async () => {
    cockpit.__setMockResponse(envelope(null));

    await attestationsApi.rollbackPolicy('incident-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/attestations/incidents/incident-1/rollback');
  });
});
