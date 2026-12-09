import type { KeylimeNotificationType, NotificationRecord } from '@/types';

const KEYLIME_TYPE_LABELS: Record<KeylimeNotificationType, string> = {
  revocation: 'Revocation',
  comm_error: 'Agent unreachable',
};

export function keylimeTypeLabel(type: KeylimeNotificationType): string {
  return KEYLIME_TYPE_LABELS[type] ?? type;
}

// RFC 5424 syslog severity levels, as reported by Keylime severity_level.
const SYSLOG_SEVERITY_LABELS = [
  'emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'informational', 'debug',
];

export function keylimeSeverityLabel(level: number | null | undefined): string | null {
  if (level == null) return null;
  return SYSLOG_SEVERITY_LABELS[level] ?? `level ${level}`;
}

export function notificationMessage(notification: NotificationRecord): string {
  const message = notification.context?.message;
  if (typeof message === 'string') return message;
  return notification.meta_data ?? '';
}

/**
 * Cockpit hash-routing target for the Alert Center filters that match a
 * notification (FR-098): severity always applies, and comm_error
 * notifications filter by the agent_unresponsive alert type. Use with
 * `cockpit.location.go(['alerts'], alertCenterOptions(...))`.
 */
export function alertCenterOptions(
  notification: NotificationRecord,
): Record<string, string> {
  const options: Record<string, string> = { severity: notification.severity };
  if (notification.keylime_type === 'comm_error') {
    options.type = 'agent_unresponsive';
  }
  return options;
}
