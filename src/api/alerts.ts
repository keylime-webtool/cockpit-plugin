import { apiGet, apiPost } from './client';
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
};
