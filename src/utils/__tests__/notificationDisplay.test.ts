import { describe, it, expect } from 'vitest';
import {
  alertCenterOptions, keylimeSeverityLabel, keylimeTypeLabel, notificationMessage,
} from '../notificationDisplay';
import type { NotificationRecord } from '@/types';

const notification = (overrides: Partial<NotificationRecord>): NotificationRecord => ({
  id: 'notification-1',
  keylime_type: 'revocation',
  agent_id: 'agent-1',
  source_channel: 'zeromq',
  event_time: '2026-12-09T10:00:00Z',
  received_at: '2026-12-09T10:00:01Z',
  signature_valid: true,
  dedup_key: 'dedup-1',
  severity: 'critical',
  ...overrides,
});

describe('keylimeTypeLabel', () => {
  it('labels revocation', () => {
    expect(keylimeTypeLabel('revocation')).toBe('Revocation');
  });

  it('labels comm_error as agent unreachable', () => {
    expect(keylimeTypeLabel('comm_error')).toBe('Agent unreachable');
  });
});

describe('keylimeSeverityLabel', () => {
  it('maps RFC 5424 syslog levels', () => {
    expect(keylimeSeverityLabel(0)).toBe('emergency');
    expect(keylimeSeverityLabel(2)).toBe('critical');
    expect(keylimeSeverityLabel(4)).toBe('warning');
    expect(keylimeSeverityLabel(6)).toBe('informational');
  });

  it('returns null for a missing level', () => {
    expect(keylimeSeverityLabel(null)).toBeNull();
    expect(keylimeSeverityLabel(undefined)).toBeNull();
  });

  it('falls back to a level label for out-of-range values', () => {
    expect(keylimeSeverityLabel(9)).toBe('level 9');
  });
});

describe('notificationMessage', () => {
  it('prefers the context message', () => {
    expect(notificationMessage(notification({
      context: { message: 'quote validation failed' },
      meta_data: 'meta',
    }))).toBe('quote validation failed');
  });

  it('falls back to meta_data', () => {
    expect(notificationMessage(notification({ meta_data: 'meta' }))).toBe('meta');
  });

  it('returns an empty string when neither is present', () => {
    expect(notificationMessage(notification({}))).toBe('');
  });
});

describe('alertCenterOptions', () => {
  it('filters by severity for revocation notifications', () => {
    expect(alertCenterOptions(notification({ severity: 'critical' })))
      .toEqual({ severity: 'critical' });
  });

  it('adds the agent_unresponsive type filter for comm_error (FR-098)', () => {
    expect(alertCenterOptions(notification({
      keylime_type: 'comm_error',
      severity: 'warning',
    }))).toEqual({ severity: 'warning', type: 'agent_unresponsive' });
  });
});
