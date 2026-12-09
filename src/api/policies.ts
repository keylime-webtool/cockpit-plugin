import { apiGet, apiPost, apiPut, apiDelete } from './client';
import type {
  Policy, PolicyVersion, PolicyImpactResult,
} from '@/types';

export const policiesApi = {
  // The backend endpoint ignores search params (verified against
  // keylime-webtool-backend), so list() takes none and the page
  // filters client-side, matching the frontend.
  list(): Promise<Policy[]> {
    return apiGet<Policy[]>('/policies');
  },

  get(policyId: string): Promise<Policy> {
    return apiGet<Policy>(`/policies/${policyId}`);
  },

  create(policy: Partial<Policy>): Promise<Policy> {
    return apiPost<Policy>('/policies', policy);
  },

  update(policyId: string, policy: Partial<Policy>): Promise<Policy> {
    return apiPut<Policy>(`/policies/${policyId}`, policy);
  },

  delete(policyId: string): Promise<void> {
    return apiDelete(`/policies/${policyId}`);
  },

  versions(policyId: string): Promise<PolicyVersion[]> {
    return apiGet<PolicyVersion[]>(`/policies/${policyId}/versions`);
  },

  diff(policyId: string, from: number, to: number): Promise<string> {
    return apiGet<string>(`/policies/${policyId}/diff`, { from, to });
  },

  rollback(policyId: string, version: number): Promise<void> {
    return apiPost(`/policies/${policyId}/rollback/${version}`);
  },

  impactAnalysis(policyId: string): Promise<PolicyImpactResult> {
    return apiPost<PolicyImpactResult>(`/policies/${policyId}/impact`);
  },

  approve(policyId: string): Promise<void> {
    return apiPost(`/policies/changes/${policyId}/approve`);
  },

  assignmentMatrix(): Promise<unknown> {
    return apiGet('/policies/assignment-matrix');
  },
};
