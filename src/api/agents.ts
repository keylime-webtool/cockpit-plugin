import { apiGet, apiPost } from './client';
import type {
  Agent, AgentDetail, AgentListParams, AgentPcrValues,
  ImaLogResponse, BootLogResponse, PaginatedResponse,
} from '@/types';
import type { Certificate } from '@/types/certificate';

/** FR-019 agent actions accepted by the backend action endpoints. */
export type AgentActionName = 'reactivate' | 'stop' | 'delete';

/**
 * FR-016 bulk actions accepted by POST /agents/bulk. Reassign Policy
 * and Export are spec'd follow-ups and not implemented yet.
 */
export type AgentBulkActionName = 'reactivate' | 'stop' | 'delete';

/**
 * FR-109: request flag for the chained Registrar registration removal.
 * Omitted from the request body when unchecked, so the default stays
 * Verifier-only (upstream `keylime_tenant -c delete` semantics).
 */
export interface ChainedDeleteOptions {
  remove_registration: boolean;
}

/**
 * FR-109: Registrar-chaining outcome reported by the backend
 * (`RegistrationRemoval`, snake_case). `no_registration` is the
 * Registrar-404 idempotent success; `failed` means the Verifier
 * deletion succeeded but the registration remains — never rolled back.
 */
export type RegistrationRemoval = 'not_requested' | 'removed' | 'no_registration' | 'failed';

/**
 * FR-109: warning payload the backend attaches when the Registrar
 * registration removal failed after the Verifier deletion succeeded.
 */
export interface DeleteWarning {
  agent_id: string;
  message: string;
}

/** FR-109: response of POST /agents/:id/actions/delete. */
export interface AgentDeleteResult {
  verifier_deleted?: boolean;
  registration?: RegistrationRemoval;
  warning?: DeleteWarning | null;
}

/** FR-109: response of POST /agents/:id/actions/delete-registration. */
export interface DeleteRegistrationResult {
  registration?: RegistrationRemoval;
  warning?: DeleteWarning | null;
}

/** FR-109: per-agent Registrar registration removal failure. */
export interface RegistrarRemovalFailure {
  agent_id: string;
  reason: string;
}

/** FR-109: Registrar-chaining summary of a bulk delete. */
export interface BulkRegistrationRemoval {
  requested: boolean;
  succeeded: number;
  failed: number;
  failures: RegistrarRemovalFailure[];
}

/** FR-016/FR-109: bulk-action response. */
export interface BulkActionResult {
  action: string;
  total: number;
  succeeded: number;
  failed: number;
  registration?: BulkRegistrationRemoval;
}

export const agentsApi = {
  list(params?: AgentListParams): Promise<PaginatedResponse<Agent>> {
    return apiGet<PaginatedResponse<Agent>>('/agents', params as Record<string, string | number | undefined>);
  },

  get(agentId: string): Promise<AgentDetail> {
    return apiGet<AgentDetail>(`/agents/${agentId}`);
  },

  search(query: string): Promise<Agent[]> {
    return apiGet<Agent[]>('/agents/search', { q: query });
  },

  action(agentId: string, action: AgentActionName): Promise<void> {
    return apiPost(`/agents/${agentId}/actions/${action}`);
  },

  /**
   * FR-019/FR-109: delete an agent from the Verifier, optionally
   * chaining the Registrar registration removal. With
   * `remove_registration` set, a Registrar failure is reported in the
   * response while the Verifier deletion stands (never transactional).
   */
  deleteAgent(agentId: string, opts?: ChainedDeleteOptions): Promise<AgentDeleteResult> {
    const body = opts?.remove_registration ? { remove_registration: true } : undefined;
    return apiPost<AgentDeleteResult>(`/agents/${agentId}/actions/delete`, body);
  },

  /**
   * FR-016/FR-109: bulk operation. `remove_registration` applies to the
   * whole selection and the response reports per-agent outcomes.
   */
  bulkAction(
    agentIds: string[],
    action: AgentBulkActionName,
    opts?: ChainedDeleteOptions,
  ): Promise<BulkActionResult> {
    const body: { agent_ids: string[]; action: AgentBulkActionName; remove_registration?: boolean } = {
      agent_ids: agentIds,
      action,
    };
    if (opts?.remove_registration) body.remove_registration = true;
    return apiPost<BulkActionResult>('/agents/bulk', body);
  },

  /**
   * FR-109: retry the Registrar registration removal only. The normal
   * delete endpoint cannot retry the chained step (the Verifier
   * deletion already succeeded, so a repeated Verifier delete would
   * fail).
   */
  deleteRegistration(agentId: string): Promise<DeleteRegistrationResult> {
    return apiPost<DeleteRegistrationResult>(`/agents/${agentId}/actions/delete-registration`);
  },

  timeline(agentId: string): Promise<unknown> {
    return apiGet(`/agents/${agentId}/timeline`);
  },

  pcrValues(agentId: string): Promise<AgentPcrValues> {
    return apiGet<AgentPcrValues>(`/agents/${agentId}/pcr`);
  },

  imaLog(agentId: string): Promise<ImaLogResponse> {
    return apiGet<ImaLogResponse>(`/agents/${agentId}/ima-log`);
  },

  bootLog(agentId: string): Promise<BootLogResponse> {
    return apiGet<BootLogResponse>(`/agents/${agentId}/boot-log`);
  },

  certificates(agentId: string): Promise<Certificate[]> {
    return apiGet<Certificate[]>(`/agents/${agentId}/certificates`);
  },

  raw(agentId: string, source?: string): Promise<unknown> {
    return apiGet(`/agents/${agentId}/raw${source ? `/${source}` : ''}`);
  },
};
