import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { performanceApi } from '../performance';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('performanceApi', () => {
  it('gets the performance summary', async () => {
    const summary = { verifier_reachable: true, circuit_breaker_state: 'closed' };
    cockpit.__setMockResponse(envelope(summary));

    const result = await performanceApi.summary();

    expect(result).toEqual(summary);
    expect(cockpit.__getLastGetPath()).toBe('/api/performance/summary');
  });

  it('gets the registrar metrics', async () => {
    cockpit.__setMockResponse(envelope({ registrar_reachable: true }));

    const result = await performanceApi.registrar();

    expect(result).toEqual({ registrar_reachable: true });
    expect(cockpit.__getLastGetPath()).toBe('/api/performance/registrar');
  });

  it('gets the verifier metrics', async () => {
    cockpit.__setMockResponse(envelope({}));

    await performanceApi.verifiers();

    expect(cockpit.__getLastGetPath()).toBe('/api/performance/verifiers');
  });

  it('gets the database metrics', async () => {
    cockpit.__setMockResponse(envelope({}));

    await performanceApi.database();

    expect(cockpit.__getLastGetPath()).toBe('/api/performance/database');
  });

  it('gets the API response times', async () => {
    cockpit.__setMockResponse(envelope([]));

    await performanceApi.apiResponseTimes();

    expect(cockpit.__getLastGetPath()).toBe('/api/performance/api-response-times');
  });

  it('gets the capacity metrics', async () => {
    cockpit.__setMockResponse(envelope({}));

    await performanceApi.capacity();

    expect(cockpit.__getLastGetPath()).toBe('/api/performance/capacity');
  });

  it('gets the integration status', async () => {
    const services = [{ name: 'Verifier', endpoint: 'http://verifier:8888', status: 'up' }];
    cockpit.__setMockResponse(envelope(services));

    const result = await performanceApi.integrations();

    expect(result).toEqual(services);
    expect(cockpit.__getLastGetPath()).toBe('/api/integrations/status');
  });
});
