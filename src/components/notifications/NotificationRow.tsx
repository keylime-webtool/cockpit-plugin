import cockpit from 'cockpit';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useFormatTimestamp } from '@/store/visualizationStore';
import { keylimeTypeLabel, notificationMessage } from '@/utils/notificationDisplay';
import type { NotificationRecord } from '@/types';

interface NotificationRowProps {
  notification: NotificationRecord;
  onMarkRead?: (notification: NotificationRecord) => void;
}

export function NotificationRow({ notification, onMarkRead }: NotificationRowProps) {
  const fmtTs = useFormatTimestamp();
  const canMarkRead = !notification.read_at && Boolean(onMarkRead);

  const handleActivate = () => onMarkRead?.(notification);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleActivate();
    }
  };

  return (
    <div
      className={`notification-row${notification.read_at ? '' : ' notification-row--unread'}`}
      style={{
        padding: '8px 12px',
        borderBottom: 'var(--pf-t--global--border--width--box--default) solid var(--pf-t--global--border--color--default)',
        background: notification.read_at ? undefined : 'var(--pf-t--global--background--color--secondary--default)',
      }}
      role={canMarkRead ? 'button' : undefined}
      tabIndex={canMarkRead ? 0 : undefined}
      aria-label={canMarkRead ? `Mark notification ${notification.id} as read` : undefined}
      onClick={canMarkRead ? handleActivate : undefined}
      onKeyDown={canMarkRead ? handleKeyDown : undefined}
    >
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <StatusBadge status={notification.severity} />
        <span style={{ fontSize: 'var(--pf-t--global--font--size--xs)', fontWeight: 600 }}>
          {keylimeTypeLabel(notification.keylime_type)}
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 'var(--pf-t--global--font--size--xs)', color: 'var(--pf-t--global--text--color--subtle)' }}>
          {fmtTs(notification.event_time)}
        </span>
      </div>
      <div style={{ fontSize: 'var(--pf-t--global--font--size--sm)', marginTop: '4px' }}>
        {notificationMessage(notification) || '--'}
      </div>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
        <a
          href={`#agents/${notification.agent_id}`}
          onClick={(event) => {
            event.stopPropagation();
            cockpit.location.go(['agents', notification.agent_id]);
          }}
          style={{ fontSize: 'var(--pf-t--global--font--size--xs)' }}
        >
          {notification.agent_id}
        </a>
        {notification.event_id && (
          <span
            style={{
              fontSize: 'var(--pf-t--global--font--size--xs)',
              fontFamily: 'var(--pf-t--global--font--family--mono)',
              color: 'var(--pf-t--global--text--color--subtle)',
            }}
          >
            {notification.event_id}
          </span>
        )}
      </div>
      <div style={{ fontSize: 'var(--pf-t--global--font--size--xs)', color: 'var(--pf-t--global--text--color--subtle)', marginTop: '2px' }}>
        Received {fmtTs(notification.received_at)}
      </div>
    </div>
  );
}
