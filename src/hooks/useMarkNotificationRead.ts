import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/api/notifications';
import type { NotificationRecord, PaginatedResponse } from '@/types';

/**
 * Marks a notification as read with an optimistic update across every
 * cached ['notifications'] query (bell badge, panel, agent history), so
 * the unread count decrements immediately. The optimistic update is
 * rolled back when the request fails (e.g. role denied, 401/403).
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => notificationsApi.markRead(notificationId),
    onMutate: async (notificationId) => {
      const previous = queryClient.getQueriesData({ queryKey: ['notifications'] });
      queryClient.setQueriesData<PaginatedResponse<NotificationRecord>>(
        { queryKey: ['notifications'] },
        (data) => markItemRead(data, notificationId),
      );
      return { previous };
    },
    onError: (_error, _notificationId, context) => {
      context?.previous.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

function markItemRead(
  data: PaginatedResponse<NotificationRecord> | undefined,
  notificationId: string,
): PaginatedResponse<NotificationRecord> | undefined {
  if (!data || !Array.isArray(data.items)) return data;
  return {
    ...data,
    items: data.items.map((item) =>
      item.id === notificationId && !item.read_at
        ? { ...item, read_at: new Date().toISOString() }
        : item,
    ),
  };
}
