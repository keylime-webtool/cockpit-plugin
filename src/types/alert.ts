import type { Severity } from './severity';

export type AlertSeverity = Severity;

export type AlertState =
    | 'new'
    | 'acknowledged'
    | 'under_investigation'
    | 'resolved'
    | 'dismissed';

export type AlertType =
    | 'attestation_failure'
    | 'cert_expiry'
    | 'policy_violation'
    | 'pcr_change'
    | 'service_down'
    | 'rate_limit'
    | 'clock_skew'
    // Keylime `comm_error` revocation notification: the agent stopped
    // responding to the verifier (FR-098).
    | 'agent_unresponsive'
    // Fleet-scoped FR-011 threshold breach (success rate, latency,
    // 24h revocation count) (FR-115).
    | 'threshold_breach';

export interface Alert {
    id: string;
    type: AlertType;
    severity: AlertSeverity;
    description: string;
    affected_agents: string[];
    state: AlertState;
    created_timestamp: string;
    acknowledged_timestamp?: string;
    assigned_to?: string;
    investigation_notes?: string;
    root_cause?: string;
    resolution?: string;
    auto_resolved: boolean;
    escalation_count: number;
    sla_window?: string;
    /**
     * Originating trigger (FR-115): 'keylime-notification', 'polling',
     * 'threshold', or the defining FR identifier for domain conditions.
     */
    source: string;
    external_ticket_id?: string;
    /** Source-independent deduplication key (FR-115, SDD 3.3.4). */
    dedup_key?: string;
    /**
     * Number of triggers merged into this alert, including the creating
     * trigger (starts at 1) (FR-115). Optional until the backend emits
     * it.
     */
    occurrence_count?: number;
    /**
     * Timestamp of the most recent trigger merged into this alert; null
     * until a second trigger merges (FR-115).
     */
    last_seen_timestamp?: string | null;
}

export interface AlertSummary {
    critical: number;
    warnings: number;
    info: number;
    active_alerts: number;
    active_critical: number;
}
