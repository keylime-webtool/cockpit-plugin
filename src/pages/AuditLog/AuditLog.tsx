import { useState } from 'react';
import { PageSection, Title, Button, Alert, FormSelect, FormSelectOption, AlertVariant } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';
import { auditApi, type AuditExportFormat } from '@/api/audit';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useFormatTimestamp } from '@/store/visualizationStore';
import type { AuditLogEntry, AuditSeverity } from '@/types';

// Audit results are free-form strings ("SUCCESS", "UNREACHABLE",
// "acknowledged", "SUCCESS (12ms)") — mirror the frontend's
// resultBadgeVariant() mapping onto StatusBadge status keys.
function resultStatusKey(result: string): string {
  const normalized = result.toLowerCase();
  if (normalized.startsWith('success')) return 'pass';
  if (/(unreachable|denied|error|fail)/.test(normalized)) return 'failed';
  if (/(acknowledged|resolved)/.test(normalized)) return 'acknowledged';
  return 'terminated';
}

const SEVERITY_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All severities' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'WARNING', label: 'Warning' },
  { value: 'INFO', label: 'Info' },
];

function triggerDownload(filename: string, mimeType: string, text: string): void {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

const COLUMNS: ColumnDef<AuditLogEntry>[] = [
  { key: 'timestamp', title: 'Time', sortable: true, render: (e) => e.timestamp },
  { key: 'actor', title: 'Actor', render: (e) => e.actor },
  { key: 'action', title: 'Action', render: (e) => e.action.replace(/_/g, ' ') },
  { key: 'resource', title: 'Resource', render: (e) => e.resource },
  { key: 'result', title: 'Result', render: (e) => <StatusBadge status={resultStatusKey(e.result)} label={e.result} /> },
  { key: 'severity', title: 'Severity', render: (e) => <StatusBadge status={e.severity} /> },
];

export function AuditLog() {
  const fmtTs = useFormatTimestamp();
  const [severity, setSeverity] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-log', severity, page],
    queryFn: () => auditApi.list({
      severity: (severity || undefined) as AuditSeverity | undefined,
      page,
      page_size: 25,
    }),
  });

  // SR-015/FR-061: surface the tamper-evident hash chain status.
  const { data: chainStatus, dataUpdatedAt: chainCheckedAt } = useQuery({
    queryKey: ['audit-log', 'chain-status'],
    queryFn: () => auditApi.verifyChain(),
  });

  const handleExport = async (format: AuditExportFormat) => {
    setExportError(null);
    try {
      const file = await auditApi.export(format, (severity || undefined) as AuditSeverity | undefined);
      triggerDownload(file.filename, file.mimeType, file.text);
    } catch {
      setExportError(`Failed to export the audit log as ${format.toUpperCase()}`);
    }
  };

  return (
    <>
      <PageSection variant="default">
        <Title headingLevel="h1">Audit Log</Title>
      </PageSection>
      <PageSection>
        {chainStatus && (
          <Alert
            isInline
            variant={chainStatus.verified ? AlertVariant.success : AlertVariant.danger}
            title={chainStatus.verified ? 'Chain Verified' : 'Chain Broken'}
          >
            <p>
              {chainStatus.total_entries} entries &middot; Last checked: {fmtTs(chainCheckedAt)}
            </p>
            {!chainStatus.verified && chainStatus.reason && (
              <p>
                {chainStatus.broken_entry_id != null && `Broken at entry #${chainStatus.broken_entry_id}: `}
                {chainStatus.reason}
              </p>
            )}
          </Alert>
        )}
      </PageSection>
      <PageSection>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <FormSelect
            aria-label="Filter by severity"
            value={severity}
            onChange={(_event, value) => { setSeverity(value); setPage(1); }}
            style={{ width: '160px' }}
          >
            {SEVERITY_OPTIONS.map((o) => (
              <FormSelectOption key={o.value} value={o.value} label={o.label} />
            ))}
          </FormSelect>
          <span style={{ flex: 1 }} />
          <Button variant="secondary" onClick={() => handleExport('csv')}>Export CSV</Button>
          <Button variant="secondary" onClick={() => handleExport('json')}>Export JSON</Button>
        </div>
        {exportError && (
          <Alert
            isInline
            variant={AlertVariant.danger}
            title={exportError}
            style={{ marginTop: '8px' }}
          />
        )}
      </PageSection>
      <PageSection>
        {isLoading ? (
          <span>Loading audit log...</span>
        ) : (
          <DataTable
            columns={COLUMNS}
            items={data?.items ?? []}
            totalItems={data?.total_items}
            page={page}
            onPageChange={setPage}
            keyExtractor={(e) => String(e.id)}
          />
        )}
      </PageSection>
    </>
  );
}
