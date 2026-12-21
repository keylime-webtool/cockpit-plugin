import { describe, it, expect, beforeEach } from 'vitest';
import cockpit from 'cockpit';
import { policiesApi } from '../policies';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

beforeEach(() => {
  cockpit.__resetMock();
});

describe('policiesApi', () => {
  it('lists policies without search params', async () => {
    const policies = [{ id: 'policy-1', name: 'Strict IMA' }];
    cockpit.__setMockResponse(envelope(policies));

    const result = await policiesApi.list();

    expect(result).toEqual(policies);
    expect(cockpit.__getLastGetPath()).toBe('/api/policies');
  });

  it('gets a single policy', async () => {
    const policy = { id: 'policy-1', name: 'Strict IMA' };
    cockpit.__setMockResponse(envelope(policy));

    const result = await policiesApi.get('policy-1');

    expect(result).toEqual(policy);
    expect(cockpit.__getLastGetPath()).toBe('/api/policies/policy-1');
  });

  it('creates a policy with name, kind, and content (FR-034)', async () => {
    const created = { id: 'policy-2', name: 'New' };
    cockpit.__setMockResponse(envelope(created));

    const result = await policiesApi.create({ name: 'New', kind: 'ima', content: 'sha256:abc' });

    expect(result).toEqual(created);
    expect(cockpit.__getLastPostPath()).toBe('/api/policies');
    expect(cockpit.__getLastPostBody()).toBe('{"name":"New","kind":"ima","content":"sha256:abc"}');
  });

  it('stages a policy change via PUT and returns the change (FR-034)', async () => {
    const change = { id: 'change-1', policy_id: 'policy-1', status: 'pending_approval', previous_version: 1, proposed_version: 2 };
    cockpit.__setMockResponse(envelope(change));

    const result = await policiesApi.update('policy-1', { content: 'sha256:def' });

    expect(result).toEqual(change);
    const opts = cockpit.__getLastRequestOptions();
    expect(opts.method).toBe('PUT');
    expect(opts.path).toBe('/api/policies/policy-1');
    expect(opts.body).toBe('{"content":"sha256:def"}');
  });

  it('approves a staged change through the change id (FR-034)', async () => {
    const approved = { id: 'change-1', status: 'approved' };
    cockpit.__setMockResponse(envelope(approved));

    const result = await policiesApi.approveChange('change-1');

    expect(result).toEqual(approved);
    expect(cockpit.__getLastPostPath()).toBe('/api/policies/changes/change-1/approve');
  });

  it('removes a policy via DELETE (FR-034)', async () => {
    cockpit.__setMockResponse('{}');

    await policiesApi.delete('policy-1');

    const opts = cockpit.__getLastRequestOptions();
    expect(opts.method).toBe('DELETE');
    expect(opts.path).toBe('/api/policies/policy-1');
  });

  it('gets the policy version history as policies (FR-035)', async () => {
    const versions = [{ id: 'policy-1', version: 1 }, { id: 'policy-1', version: 2 }];
    cockpit.__setMockResponse(envelope(versions));

    const result = await policiesApi.versions('policy-1');

    expect(result).toEqual(versions);
    expect(cockpit.__getLastGetPath()).toBe('/api/policies/policy-1/versions');
  });

  it('gets the diff between two versions with v1/v2 params (FR-035)', async () => {
    cockpit.__setMockResponse(envelope('- old\n+ new'));

    const result = await policiesApi.diff('policy-1', 1, 2);

    expect(result).toBe('- old\n+ new');
    expect(cockpit.__getLastGetPath()).toBe('/api/policies/policy-1/diff?v1=1&v2=2');
  });

  it('rolls back a policy to a version (FR-035)', async () => {
    const restored = { id: 'policy-1', version: 2 };
    cockpit.__setMockResponse(envelope(restored));

    const result = await policiesApi.rollback('policy-1', 2);

    expect(result).toEqual(restored);
    expect(cockpit.__getLastPostPath()).toBe('/api/policies/policy-1/rollback/2');
  });

  it('analyzes the impact of a policy (FR-038)', async () => {
    const impact = {
      policy_id: 'policy-1',
      unaffected_agents: 3,
      affected_agents: 1,
      will_fail_agents: 0,
      hashes_added: 0,
      hashes_removed: 0,
      hashes_modified: 0,
      recommendation: 'No agents use this policy — safe to update.',
    };
    cockpit.__setMockResponse(envelope(impact));

    const result = await policiesApi.impactAnalysis('policy-1');

    expect(result).toEqual(impact);
    expect(cockpit.__getLastPostPath()).toBe('/api/policies/policy-1/impact');
  });

  it('gets the assignment matrix', async () => {
    cockpit.__setMockResponse(envelope([]));

    await policiesApi.assignmentMatrix();

    expect(cockpit.__getLastGetPath()).toBe('/api/policies/assignment-matrix');
  });
});
