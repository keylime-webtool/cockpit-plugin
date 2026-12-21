import { apiGet, apiPost } from './client';
import type {
  AttestationSummary, AttestationTimelinePoint,
  AttestationFailuresParams, AttestationFailure,
  AttestationIncident, PaginatedResponse,
} from '@/types';

export const attestationsApi = {
  summary(range?: string): Promise<AttestationSummary> {
    return apiGet<AttestationSummary>('/attestations/summary', { range });
  },

  timeline(range?: string): Promise<AttestationTimelinePoint[]> {
    return apiGet<AttestationTimelinePoint[]>('/attestations/timeline', { range });
  },

  /**
   * FR-114: the unified Failures list, one page at a time (FR-112).
   * `result` composes with the FR-110 KPI-card filter; the backend
   * scopes items and orders them newest-first, so the page beyond the
   * last page is empty but still reports correct totals.
   */
  failures(range?: string, params?: AttestationFailuresParams): Promise<PaginatedResponse<AttestationFailure>> {
    return apiGet<PaginatedResponse<AttestationFailure>>('/attestations/failures', {
      range,
      page: params?.page,
      page_size: params?.page_size,
      result: params?.result,
    });
  },

  incidents(range?: string): Promise<AttestationIncident[]> {
    return apiGet<AttestationIncident[]>('/attestations/incidents', { range });
  },

  rollbackPolicy(incidentId: string): Promise<void> {
    return apiPost(`/attestations/incidents/${incidentId}/rollback`);
  },
};
