import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { auditApi } from '../audit';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('auditApi', () => {
  it('lists audit entries with filters and pagination', async () => {
    const page = { items: [], page: 1, page_size: 25, total_items: 0, total_pages: 0 };
    cockpit.__setMockResponse(envelope(page));

    const result = await auditApi.list({
      severity: 'WARNING',
      action: 'config_change',
      actor: 'admin',
      start: '2026-11-01',
      end: '2026-12-01',
      page: 1,
      page_size: 25,
    });

    expect(result).toEqual(page);
    expect(cockpit.__getLastGetPath()).toBe(
      '/api/audit-log?severity=WARNING&action=config_change&actor=admin&start=2026-11-01&end=2026-12-01&page=1&page_size=25',
    );
  });

  it('lists audit entries without params', async () => {
    cockpit.__setMockResponse(envelope({ items: [] }));

    await auditApi.list();

    expect(cockpit.__getLastGetPath()).toBe('/api/audit-log');
  });

  it('exports the audit log in csv format', async () => {
    cockpit.__setMockResponse('timestamp,actor\n');

    const result = await auditApi.export('csv');

    expect(result.text).toBe('timestamp,actor\n');
    expect(result.mimeType).toBe('text/csv');
    expect(result.filename).toMatch(/^audit-log-\S+\.csv$/);
    expect(cockpit.__getLastGetPath()).toBe('/api/audit-log/export?format=csv');
  });

  it('exports the audit log in json format with a severity filter', async () => {
    cockpit.__setMockResponse('[]');

    const result = await auditApi.export('json', 'CRITICAL');

    expect(result.text).toBe('[]');
    expect(result.mimeType).toBe('application/json');
    expect(result.filename).toMatch(/^audit-log-\S+\.json$/);
    expect(cockpit.__getLastGetPath()).toBe('/api/audit-log/export?format=json&severity=CRITICAL');
  });

  it('verifies the hash chain', async () => {
    const status = { verified: true, total_entries: 42 };
    cockpit.__setMockResponse(envelope(status));

    const result = await auditApi.verifyChain();

    expect(result).toEqual(status);
    expect(cockpit.__getLastGetPath()).toBe('/api/audit-log/verify');
  });

  it('reports a broken chain when verification fails', async () => {
    // cockpit.http rejects non-2xx responses (the backend reports a
    // broken chain as HTTP 409) without exposing the body.
    cockpit.__setMockResponse('not json');

    const result = await auditApi.verifyChain();

    expect(result.verified).toBe(false);
    expect(result.reason).toBe('Chain verification request failed');
  });
});
