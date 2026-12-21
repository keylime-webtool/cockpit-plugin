export type AttestationResult = 'pass' | 'fail';

export type FailureType =
    | 'quote_invalid'
    | 'policy_violation'
    | 'evidence_chain_broken'
    | 'boot_violation'
    | 'timeout'
    | 'pcr_mismatch'
    | 'clock_skew'
    | 'unknown';

export interface VerificationStage {
    stage: string;
    status: AttestationResult;
    duration_ms: number;
}

export interface Attestation {
    agent_id: string;
    timestamp: string;
    result: AttestationResult;
    failure_type?: FailureType;
    failure_reason?: string;
    latency_ms: number;
    verification_pipeline_stages: VerificationStage[];
}

export interface AttestationSummary {
    total_successful: number;
    total_failed: number;
    total_timed_out: number;
    average_latency_ms: number;
    success_rate: number;
}

export interface AttestationTimelinePoint {
    hour: string;
    successful: number;
    failed: number;
    timed_out: number;
}

export interface FailureCategoryCount {
    type: FailureType;
    count: number;
    percentage: number;
}

/**
 * FR-110 result drill-down values accepted by the backend's failure
 * endpoints: failed = failure_type != 'TIMEOUT', timed_out = 'TIMEOUT'.
 */
export type AttestationResultFilter = 'failed' | 'timed_out';

/**
 * FR-112 request parameters for the paginated failure categorization
 * list (GET /api/attestations/failures). `page` is 1-based and defaults
 * to 1; `page_size` defaults to 25 and is capped at 100 by the backend.
 */
export interface AttestationFailuresParams {
    page?: number;
    page_size?: number;
    result?: AttestationResultFilter;
}

/**
 * FR-114: one failure event of the unified Failures list as returned
 * by GET /api/attestations/failures (the items of PaginatedResponse),
 * ordered newest-first by the backend. Categories follow FR-025.
 */
export interface AttestationFailure {
    agent_id: string;
    detail: string | null;
    failure_type: string;
    severity: string;
    timestamp: string;
}

export interface AttestationIncident {
    id: string;
    affected_agents: string[];
    failure_type: FailureType;
    root_cause_suggestion: string;
    first_seen: string;
    last_seen: string;
    count: number;
}
