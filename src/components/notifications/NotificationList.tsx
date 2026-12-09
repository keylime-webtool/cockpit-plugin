import { EmptyState, EmptyStateBody } from '@patternfly/react-core';
import { NotificationRow } from './NotificationRow';
import type { NotificationRecord } from '@/types';

interface NotificationListProps {
  notifications: NotificationRecord[];
  onMarkRead?: (notification: NotificationRecord) => void;
}

/** FR-009: empty state is "No new notifications". */
export function NotificationList({ notifications, onMarkRead }: NotificationListProps) {
  if (notifications.length === 0) {
    return (
      <EmptyState variant="xs" titleText="No new notifications" headingLevel="h4">
        <EmptyStateBody>
          Keylime revocation and agent-unreachable notifications will appear here.
        </EmptyStateBody>
      </EmptyState>
    );
  }

  return (
    <ul className="notification-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {notifications.map((notification) => (
        <li key={notification.id}>
          <NotificationRow notification={notification} onMarkRead={onMarkRead} />
        </li>
      ))}
    </ul>
  );
}
