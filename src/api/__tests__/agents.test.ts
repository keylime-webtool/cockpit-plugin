import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { agentsApi } from '../agents';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('agentsApi', () => {
  it('lists agents with pagination params', async () => {
    const page = { items: [], page: 2, page_size: 50, total_items: 0, total_pages: 0 };
    cockpit.__setMockResponse(envelope(page));

    const result = await agentsApi.list({ page: 2, per_page: 50 });

    expect(result).toEqual(page);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents?page=2&per_page=50');
  });

  it('lists agents without params', async () => {
    cockpit.__setMockResponse(envelope({ items: [] }));

    await agentsApi.list();

    expect(cockpit.__getLastGetPath()).toBe('/api/agents');
  });

  it('gets a single agent', async () => {
    const agent = { id: 'agent-1', state: 'PASS' };
    cockpit.__setMockResponse(envelope(agent));

    const result = await agentsApi.get('agent-1');

    expect(result).toEqual(agent);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1');
  });

  it('searches agents by query', async () => {
    cockpit.__setMockResponse(envelope([]));

    await agentsApi.search('web');

    expect(cockpit.__getLastGetPath()).toBe('/api/agents/search?q=web');
  });

  it('performs an action on an agent', async () => {
    cockpit.__setMockResponse(envelope(null));

    await agentsApi.action('agent-1', 'stop');

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/stop');
  });

  it('sends a bulk action with agent ids', async () => {
    cockpit.__setMockResponse(envelope(null));

    await agentsApi.bulkAction(['agent-1', 'agent-2'], 'reactivate');

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/bulk');
    expect(cockpit.__getLastPostBody()).toBe('{"agent_ids":["agent-1","agent-2"],"action":"reactivate"}');
  });

  it('deletes an agent without the chained flag by default (FR-109)', async () => {
    cockpit.__setMockResponse(envelope({ verifier_deleted: true, registration: 'not_requested' }));

    await agentsApi.deleteAgent('agent-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete');
    expect(cockpit.__getLastPostBody()).toBeUndefined();
  });

  it('sends remove_registration when the chained delete option is set (FR-109)', async () => {
    cockpit.__setMockResponse(envelope({ verifier_deleted: true, registration: 'removed' }));

    await agentsApi.deleteAgent('agent-1', { remove_registration: true });

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete');
    expect(cockpit.__getLastPostBody()).toBe('{"remove_registration":true}');
  });

  it('sends remove_registration for the whole bulk selection (FR-109)', async () => {
    cockpit.__setMockResponse(envelope({
      action: 'delete',
      total: 2,
      succeeded: 2,
      failed: 0,
      registration: { requested: true, succeeded: 2, failed: 0, failures: [] },
    }));

    await agentsApi.bulkAction(['agent-1', 'agent-2'], 'delete', { remove_registration: true });

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/bulk');
    expect(cockpit.__getLastPostBody()).toBe('{"agent_ids":["agent-1","agent-2"],"action":"delete","remove_registration":true}');
  });

  it('retries the Registrar registration removal through the dedicated endpoint (FR-109)', async () => {
    cockpit.__setMockResponse(envelope({ registration: 'removed' }));

    await agentsApi.deleteRegistration('agent-1');

    expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete-registration');
  });

  it('gets the agent timeline', async () => {
    cockpit.__setMockResponse(envelope([]));

    await agentsApi.timeline('agent-1');

    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/timeline');
  });

  it('gets the agent PCR values', async () => {
    const pcr = { hash_alg: 'sha256', pcrs: { '0': 'abc' } };
    cockpit.__setMockResponse(envelope(pcr));

    const result = await agentsApi.pcrValues('agent-1');

    expect(result).toEqual(pcr);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/pcr');
  });

  it('gets the agent IMA log', async () => {
    const imaLog = { entries: [] };
    cockpit.__setMockResponse(envelope(imaLog));

    const result = await agentsApi.imaLog('agent-1');

    expect(result).toEqual(imaLog);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/ima-log');
  });

  it('gets the agent boot log', async () => {
    const bootLog = { entries: [] };
    cockpit.__setMockResponse(envelope(bootLog));

    const result = await agentsApi.bootLog('agent-1');

    expect(result).toEqual(bootLog);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/boot-log');
  });

  it('gets the agent certificates', async () => {
    const certificates = [{ type: 'aik' }];
    cockpit.__setMockResponse(envelope(certificates));

    const result = await agentsApi.certificates('agent-1');

    expect(result).toEqual(certificates);
    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/certificates');
  });

  it('gets raw agent data without a source', async () => {
    cockpit.__setMockResponse(envelope({}));

    await agentsApi.raw('agent-1');

    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/raw');
  });

  it('gets raw agent data for a specific source', async () => {
    cockpit.__setMockResponse(envelope({}));

    await agentsApi.raw('agent-1', 'ima');

    expect(cockpit.__getLastGetPath()).toBe('/api/agents/agent-1/raw/ima');
  });
});
