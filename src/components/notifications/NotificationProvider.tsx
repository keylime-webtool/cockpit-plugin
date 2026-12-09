import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useToasts } from './ToastContext';
import type { NotificationRecord } from '@/types';

const NOTIFICATION_CREATED = 'notification.created';
const TOAST_DEDUP_WINDOW_MS = 10_000;

/**
 * FR-100: subscribes to the backend `notifications` WebSocket channel
 * and reacts to `notification.created` events by refreshing every
 * ['notifications'] query (bell badge, panel, agent history) without
 * polling, and by showing a toast for critical notifications.
 * Duplicate records arriving within a short window (same dedup_key)
 * are coalesced into a single toast.
 *
 * Cockpit divergence: the backend exposes a single /ws/events endpoint
 * with a `?channel=` pre-subscribe query parameter (verified against
 * keylime-webtool-backend), so the subscription uses that contract
 * instead of the frontend's per-channel URLs. The feed is enabled once
 * the Cockpit session is initialized — every Cockpit user is
 * PAM-authenticated; if the backend rejects the upgrade the hook
 * reconnects with backoff and REST polling keeps the badge current.
 */
export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { showToast } = useToasts();
  const initialized = useCockpitAuth((s) => s.initialized);
  const recentToastKeysRef = useRef<Map<string, number>>(new Map());

  useWebSocket({
    path: '/ws/events?channel=notifications',
    enabled: initialized,
    onMessage: (data) => {
      const notification = asNotificationCreated(data);
      if (!notification) return;
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (notification.severity !== 'critical') return;
      if (wasToastShownRecently(notification.dedup_key, recentToastKeysRef.current)) return;
      showToast(notification);
    },
  });

  return <>{children}</>;
}

function asNotificationCreated(data: unknown): NotificationRecord | null {
  if (typeof data !== 'object' || data === null) return null;
  const { type, data: record } = data as { type?: unknown; data?: unknown };
  if (type !== NOTIFICATION_CREATED) return null;
  if (typeof record !== 'object' || record === null) return null;
  if (typeof (record as { id?: unknown }).id !== 'string') return null;
  return record as NotificationRecord;
}

function wasToastShownRecently(dedupKey: string | undefined, recent: Map<string, number>): boolean {
  if (!dedupKey) return false;
  const now = Date.now();
  const lastShownAt = recent.get(dedupKey);
  recent.set(dedupKey, now);
  return lastShownAt != null && now - lastShownAt < TOAST_DEDUP_WINDOW_MS;
}
