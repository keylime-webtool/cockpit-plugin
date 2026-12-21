import { apiGet, apiPost, apiPut } from './client';
import type {
  Alert, AlertSummary, PaginatedResponse,
  AlertSeverity, AlertState, AlertType,
} from '@/types';

export interface AlertListParams {
  severity?: AlertSeverity;
  state?: AlertState;
  type?: AlertType;
  page?: number;
  per_page?: number;
}

/**
 * FR-011 configurable alert thresholds (defaults per FR-011):
 * attestation success-rate floor (%), latency ceiling
 * (x quote_interval), certificate expiry warning window (days),
 * per-agent consecutive failure/timeout counts, and the rolling
 * 24-hour revocation event count.
 */
export interface AlertThresholds {
  attestation_success_rate: number;
  latency_ceiling_factor: number;
  cert_expiry_days: number;
  consecutive_failures: number;
  consecutive_timeouts: number;
  revocation_events_24h: number;
}

export const alertsApi = {
  list(params?: AlertListParams): Promise<PaginatedResponse<Alert>> {
    return apiGet<PaginatedResponse<Alert>>(
      '/alerts',
      params as Record<string, string | number | undefined>,
    );
  },

  summary(): Promise<AlertSummary> {
    return apiGet<AlertSummary>('/alerts/summary');
  },

  get(alertId: string): Promise<Alert> {
    return apiGet<Alert>(`/alerts/${alertId}`);
  },

  acknowledge(alertId: string): Promise<void> {
    return apiPost(`/alerts/${alertId}/acknowledge`);
  },

  investigate(alertId: string, assignedTo?: string): Promise<void> {
    return apiPost(`/alerts/${alertId}/investigate`, { assigned_to: assignedTo });
  },

  resolve(alertId: string, resolution?: string): Promise<void> {
    return apiPost(`/alerts/${alertId}/resolve`, resolution ? { resolution } : undefined);
  },

  dismiss(alertId: string): Promise<void> {
    return apiPost(`/alerts/${alertId}/dismiss`);
  },

  escalate(alertId: string): Promise<void> {
    return apiPost(`/alerts/${alertId}/escalate`);
  },

  /**
   * FR-011: configure the alert thresholds (Admin only, SR-003). The
   * backend handler is still a stub returning 500 "not implemented",
   * so callers must degrade gracefully when this rejects.
   */
  updateThresholds(config: AlertThresholds): Promise<void> {
    return apiPut('/alerts/thresholds', config);
  },
};
