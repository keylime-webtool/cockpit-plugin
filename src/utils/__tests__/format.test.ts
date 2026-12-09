import { describe, it, expect } from 'vitest';
import { formatTimestamp } from '../format';

describe('formatTimestamp', () => {
  const date = '2026-12-09T10:20:30Z';

  it('returns a placeholder for nullish values', () => {
    expect(formatTimestamp(null, 'UTC')).toBe('--');
    expect(formatTimestamp(undefined, 'UTC')).toBe('--');
  });

  it('returns the raw value when it is not a valid date', () => {
    expect(formatTimestamp('not a date', 'UTC')).toBe('not a date');
  });

  it('formats with the default date format in UTC', () => {
    const result = formatTimestamp(date, 'UTC');
    expect(result).toMatch(/^09-12-2026, \d{2}:\d{2}:\d{2}$/);
  });

  it('honors the configured date format', () => {
    const result = formatTimestamp(date, 'UTC', 'YYYY-MM-DD');
    expect(result).toMatch(/^2026-12-09, /);
  });

  it('supports every date format', () => {
    for (const format of ['YYYY/MM/DD', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MM-YYYY', 'MM-DD-YYYY']) {
      const result = formatTimestamp(date, 'UTC', format);
      expect(result).toContain('2026');
      expect(result).toMatch(/^\d{2,4}[-/]\d{2}[-/]\d{2,4}, \d{2}:\d{2}:\d{2}$/);
    }
  });

  it('renders a 12-hour clock when configured', () => {
    const result = formatTimestamp(date, 'UTC', 'YYYY-MM-DD', '12h');
    expect(result).toMatch(/ (AM|PM)$/);
  });

  it('passes through Intl options', () => {
    const result = formatTimestamp(date, 'UTC', 'YYYY-MM-DD', '24h', { dateStyle: 'full' });
    expect(result).toContain('2026');
    expect(result).toContain('December');
  });
});
