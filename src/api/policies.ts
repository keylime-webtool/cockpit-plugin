import { apiGet, apiPost, apiPut, apiDelete } from './client';
import type {
  Policy, PolicyChange, ImpactAnalysis, PolicyKind,
} from '@/types';

export interface CreatePolicyRequest {
  name: string;
  kind: PolicyKind;
  content: string;
}

export interface UpdatePolicyRequest {
  content: string;
}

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

  /** FR-034: create a policy (POST /api/policies, Admin only). */
  create(data: CreatePolicyRequest): Promise<Policy> {
    return apiPost<Policy>('/policies', data);
  },

  /**
   * FR-034: stage a policy change (PUT /api/policies/:id, Admin
   * only). The change is returned in `pending_approval` state; a
   * single Admin applies it via approveChange().
   */
  update(policyId: string, data: UpdatePolicyRequest): Promise<PolicyChange> {
    return apiPut<PolicyChange>(`/policies/${policyId}`, data);
  },

  /**
   * FR-034: apply a staged change (POST /api/policies/changes/:id/
   * approve, Admin only). The approval is recorded in the hash-chained
   * audit log (FR-042) before the content is written to Keylime.
   */
  approveChange(changeId: string): Promise<PolicyChange> {
    return apiPost<PolicyChange>(`/policies/changes/${changeId}/approve`);
  },

  /** FR-034: delete a policy (DELETE /api/policies/:id, Admin only). */
  delete(policyId: string): Promise<void> {
    return apiDelete(`/policies/${policyId}`);
  },

  /** FR-035: version history (GET /api/policies/:id/versions). */
  versions(policyId: string): Promise<Policy[]> {
    return apiGet<Policy[]>(`/policies/${policyId}/versions`);
  },

  /** FR-035: side-by-side diff of two versions (?v1=X&v2=Y). */
  diff(policyId: string, v1: number, v2: number): Promise<string> {
    return apiGet<string>(`/policies/${policyId}/diff`, { v1, v2 });
  },

  /** FR-035: roll back to a version (POST /api/policies/:id/rollback/:version, Admin only). */
  rollback(policyId: string, version: number): Promise<Policy> {
    return apiPost<Policy>(`/policies/${policyId}/rollback/${version}`);
  },

  /** FR-038: pre-update impact analysis (POST /api/policies/:id/impact). */
  impactAnalysis(policyId: string): Promise<ImpactAnalysis> {
    return apiPost<ImpactAnalysis>(`/policies/${policyId}/impact`);
  },

  assignmentMatrix(): Promise<unknown> {
    return apiGet('/policies/assignment-matrix');
  },
};
