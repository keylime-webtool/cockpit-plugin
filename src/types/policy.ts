export type PolicyKind = 'ima' | 'measured_boot';

export interface Policy {
    id: string;
    name: string;
    kind: PolicyKind;
    version: number;
    checksum: string;
    entry_count: number;
    assigned_agents: number;
    created_at: string;
    updated_at: string;
    updated_by: string;
    content: string | null;
}

/**
 * Approval trail of a staged policy change (SDD 3.6.3). The default
 * flow goes straight from submission to single-Admin approval; the
 * remaining statuses are the hook for optional external gating.
 */
export type ApprovalStatus =
    | 'draft'
    | 'pending_approval'
    | 'approved'
    | 'rejected'
    | 'expired';

/** A staged policy change returned by PUT /policies/:id (FR-034). */
export interface PolicyChange {
    id: string;
    policy_id: string;
    drafter: string;
    approver: string | null;
    status: ApprovalStatus;
    previous_version: number;
    proposed_version: number;
    submitted_at: string;
    expires_at: string;
    approved_at: string | null;
    staged_content: string | null;
}

/** Impact analysis result for POST /policies/:id/impact (FR-038). */
export interface ImpactAnalysis {
    policy_id: string;
    unaffected_agents: number;
    affected_agents: number;
    will_fail_agents: number;
    hashes_added: number;
    hashes_removed: number;
    hashes_modified: number;
    recommendation: string;
}
