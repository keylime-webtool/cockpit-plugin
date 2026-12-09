import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Card, CardBody, FormSelect, FormSelectOption, NotificationBadge, TextInput,
} from '@patternfly/react-core';
import { notificationsApi } from '@/api/notifications';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { useMarkNotificationRead } from '@/hooks/useMarkNotificationRead';
import type { KeylimeNotificationType, NotificationRecord } from '@/types';
import { NotificationList } from './NotificationList';

const NOTIFICATION_PAGE_SIZE = 50;

const TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All types' },
  { value: 'revocation', label: 'Revocation' },
  { value: 'comm_error', label: 'Agent unreachable' },
];

const SEVERITY_OPTIONS = [
  { value: '', label: 'All severities' },
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

/** FR-096: unread means read_at is null (or absent). */
function isUnread(notification: NotificationRecord): boolean {
  return notification.read_at === null || notification.read_at === undefined;
}

/**
 * FR-009: in-app notification bell with unread badge count. The
 * notifications endpoint is everyone-readable, so the bell fetches
 * regardless of the session state; when the request fails (e.g. a
 * strict backend rejecting the request) the bell hides itself.
 */
export function NotificationBell() {
  const canWrite = useCockpitAuth((s) => s.canWrite);
  const [panelOpen, setPanelOpen] = useState(false);
  const [agentFilter, setAgentFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<KeylimeNotificationType | ''>('');
  const [severityFilter, setSeverityFilter] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: recent, isError } = useQuery({
    queryKey: ['notifications', 'list', '', '', ''],
    queryFn: () => notificationsApi.list({ per_page: NOTIFICATION_PAGE_SIZE }),
  });

  const { data: filtered } = useQuery({
    queryKey: ['notifications', 'list', agentFilter, typeFilter, severityFilter],
    queryFn: () =>
      notificationsApi.list({
        agent_id: agentFilter || undefined,
        type: typeFilter || undefined,
        severity: severityFilter || undefined,
        per_page: NOTIFICATION_PAGE_SIZE,
      }),
    enabled: panelOpen,
  });

  const markRead = useMarkNotificationRead();
  // Mark-read is Operator+ (SR-003): the affordance is absent for the
  // Viewer role.
  const handleMarkRead = canWrite()
    ? (notification: NotificationRecord) => markRead.mutate(notification.id)
    : undefined;

  useEffect(() => {
    if (!panelOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setPanelOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanelOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [panelOpen]);

  if (isError) {
    return null;
  }

  const recentItems: NotificationRecord[] = recent?.items ?? [];
  const unreadCount = recentItems.filter(isUnread).length;
  const panelItems: NotificationRecord[] = filtered?.items ?? recentItems;

  const bellLabel = unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications';

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <NotificationBadge
        count={unreadCount}
        variant={unreadCount > 0 ? 'unread' : 'read'}
        isExpanded={panelOpen}
        aria-label={bellLabel}
        onClick={() => setPanelOpen((open) => !open)}
      />

      {panelOpen && (
        <Card
          role="dialog"
          aria-label="Notifications"
          component="div"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: '420px',
            maxHeight: '60vh',
            zIndex: 200,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <CardBody style={{ borderBottom: 'var(--pf-t--global--border--width--divider--default) solid var(--pf-t--global--border--color--default)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <strong>Notifications</strong>
              {unreadCount > 0 && <span>{unreadCount} unread</span>}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <TextInput
                type="search"
                aria-label="Filter notifications by agent"
                placeholder="Filter by agent"
                value={agentFilter}
                onChange={(_event, value) => setAgentFilter(value)}
                style={{ flex: 1, minWidth: '100px' }}
              />
              <FormSelect
                aria-label="Filter notifications by type"
                value={typeFilter}
                onChange={(_event, value) => setTypeFilter(value as KeylimeNotificationType | '')}
              >
                {TYPE_OPTIONS.map((option) => (
                  <FormSelectOption key={option.value} value={option.value} label={option.label} />
                ))}
              </FormSelect>
              <FormSelect
                aria-label="Filter notifications by severity"
                value={severityFilter}
                onChange={(_event, value) => setSeverityFilter(value)}
              >
                {SEVERITY_OPTIONS.map((option) => (
                  <FormSelectOption key={option.value} value={option.value} label={option.label} />
                ))}
              </FormSelect>
            </div>
          </CardBody>
          <CardBody style={{ overflowY: 'auto', padding: 0 }}>
            <NotificationList notifications={panelItems} onMarkRead={handleMarkRead} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
