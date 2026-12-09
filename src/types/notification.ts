import type { Severity } from './severity';

/**
 * Keylime revocation notification types ingested by the backend
 * (FR-096): `revocation` is an attestation failure, `comm_error`
 * means the agent stopped responding to the verifier (mapped to the
 * `agent_unresponsive` alert type by FR-098).
 */
export type KeylimeNotificationType = 'revocation' | 'comm_error';

/** Ingested notification record served by GET /alerts/notifications. */
export interface NotificationRecord {
  id: string;
  keylime_type: KeylimeNotificationType;
  agent_id: string;
  event_id?: string | null;
  severity_label?: string | null;
  context?: Record<string, unknown> | null;
  meta_data?: string | null;
  source_channel: 'zeromq' | 'webhook';
  event_time: string;
  received_at: string;
  signature_valid: boolean;
  dedup_key: string;
  /** FR-096: unread means read_at is null (or absent). */
  read_at?: string | null;
  severity: Severity;
}

export interface NotificationListParams {
  agent_id?: string;
  type?: string;
  severity?: string;
  page?: number;
  per_page?: number;
}
