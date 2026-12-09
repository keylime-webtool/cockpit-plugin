import { apiGet, apiPut } from './client';
import type { NotificationListParams, NotificationRecord, PaginatedResponse } from '@/types';

export const notificationsApi = {
  /**
   * FR-009/FR-096: ingested notification records for the bell, the
   * agent history, ordered by received_at descending. The endpoint is
   * everyone-readable, so the bell fetches it regardless of role.
   */
  list(params?: NotificationListParams): Promise<PaginatedResponse<NotificationRecord>> {
    return apiGet<PaginatedResponse<NotificationRecord>>('/alerts/notifications', {
      agent_id: params?.agent_id,
      type: params?.type,
      severity: params?.severity,
      page: params?.page,
      per_page: params?.per_page,
    });
  },

  markRead(notificationId: string): Promise<NotificationRecord> {
    return apiPut<NotificationRecord>(`/alerts/notifications/${notificationId}/read`);
  },
};
