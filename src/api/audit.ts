import { apiGet, apiGetRaw } from './client';
import type { AuditLogEntry, HashChainStatus, PaginatedResponse, AuditSeverity } from '@/types';

export interface AuditListParams {
  severity?: AuditSeverity;
  action?: string;
  actor?: string;
  start?: string;
  end?: string;
  page?: number;
  page_size?: number;
}

export type AuditExportFormat = 'csv' | 'json';

/**
 * Export payload (FR-042). Cockpit divergence: cockpit.http() does not
 * expose response headers, so the filename from Content-Disposition is
 * not available and a timestamped fallback is used instead.
 */
export interface AuditExportFile {
  text: string;
  filename: string;
  mimeType: string;
}

const EXPORT_MIME_TYPES: Record<AuditExportFormat, string> = {
  csv: 'text/csv',
  json: 'application/json',
};

function fallbackFilename(format: AuditExportFormat): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `audit-log-${timestamp}.${format}`;
}

export const auditApi = {
  list(params?: AuditListParams): Promise<PaginatedResponse<AuditLogEntry>> {
    return apiGet<PaginatedResponse<AuditLogEntry>>(
      '/audit-log',
      params as Record<string, string | number | undefined>,
    );
  },

  /**
   * GET /audit-log/export -- the backend serves the raw file (not the
   * JSON envelope), so this bypasses the envelope unwrapping.
   */
  async export(format: AuditExportFormat, severity?: AuditSeverity): Promise<AuditExportFile> {
    const text = await apiGetRaw('/audit-log/export', {
      format,
      severity,
    });
    return {
      text,
      filename: fallbackFilename(format),
      mimeType: EXPORT_MIME_TYPES[format],
    };
  },

  /**
   * GET /audit-log/verify -- a broken chain is reported by the backend
   * as HTTP 409 with the status in the body. cockpit.http() rejects
   * non-2xx responses without exposing the body, so any request
   * failure is surfaced as a not-verified status (the verify endpoint
   * only fails when the chain is broken or the backend is unreachable,
   * and both must not render as "verified").
   */
  verifyChain(): Promise<HashChainStatus> {
    return apiGet<HashChainStatus>('/audit-log/verify').catch(() => ({
      verified: false,
      total_entries: 0,
      reason: 'Chain verification request failed',
    }));
  },
};
