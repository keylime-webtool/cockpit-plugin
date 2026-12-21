import { useState } from 'react';
import cockpit from 'cockpit';
import { PageSection, Title, Grid, GridItem, Button, Alert, FormSelect, FormSelectOption } from '@patternfly/react-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { alertsApi, type AlertListParams } from '@/api/alerts';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { useFormatTimestamp } from '@/store/visualizationStore';
import { usePageLocation } from '@/hooks/usePageLocation';
import { KpiCard } from '@/components/common/KpiCard';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Alert as AlertType, AlertState } from '@/types';

type AlertActionName = 'acknowledge' | 'investigate' | 'resolve' | 'dismiss' | 'escalate';

/**
 * FR-047 lifecycle: New → Acknowledged → Under Investigation →
 * Resolved or Dismissed. Every non-terminal state offers all valid
 * actions; terminal states offer none.
 */
const ROW_ACTIONS: Record<AlertState, readonly AlertActionName[]> = {
  new: ['acknowledge', 'investigate', 'resolve', 'dismiss', 'escalate'],
  acknowledged: ['investigate', 'resolve', 'dismiss', 'escalate'],
  under_investigation: ['resolve', 'dismiss', 'escalate'],
  resolved: [],
  dismissed: [],
};

const ACTION_LABELS: Record<AlertActionName, string> = {
  acknowledge: 'Acknowledge',
  investigate: 'Investigate',
  resolve: 'Resolve',
  dismiss: 'Dismiss',
  escalate: 'Escalate',
};

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'attestation_failure', label: 'Attestation Failure' },
  { value: 'cert_expiry', label: 'Cert Expiry' },
  { value: 'policy_violation', label: 'Policy Violation' },
  { value: 'pcr_change', label: 'PCR Change' },
  { value: 'service_down', label: 'Service Down' },
  { value: 'rate_limit', label: 'Rate Limit' },
  { value: 'clock_skew', label: 'Clock Skew' },
  // Keylime `comm_error` notifications map here (FR-098).
  { value: 'agent_unresponsive', label: 'Agent Unresponsive' },
  // Fleet-scoped FR-011 threshold breach (FR-115).
  { value: 'threshold_breach', label: 'Threshold Breach' },
];

const STATE_OPTIONS = [
  { value: '', label: 'All states' },
  { value: 'new', label: 'New' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'under_investigation', label: 'Investigating' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const SEVERITY_OPTIONS = [
  { value: '', label: 'All severities' },
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

function backendErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Alert action failed';
}

function useAlertAction(
  action: (alertId: string) => Promise<unknown>,
  onFailure: (message: string) => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
    onError: (error) => onFailure(backendErrorMessage(error)),
  });
}

function optionValue(options: Record<string, string | string[]>, key: string): string {
  const value = options[key];
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function Alerts() {
  const fmtTs = useFormatTimestamp();
  const canWrite = useCockpitAuth((s) => s.canWrite);
  const location = usePageLocation();
  const severityFilter = optionValue(location.options, 'severity');
  const stateFilter = optionValue(location.options, 'state');
  const typeFilter = optionValue(location.options, 'type');
  const [page, setPage] = useState(1);

  const setFilter = (key: string, value: string) => {
    const next: Record<string, string> = {};
    const current: Record<string, string> = {
      severity: severityFilter,
      state: stateFilter,
      type: typeFilter,
    };
    for (const [k, v] of Object.entries(current)) {
      if (v) next[k] = v;
    }
    if (value) {
      next[key] = value;
    } else {
      delete next[key];
    }
    cockpit.location.go(['alerts'], next);
  };

  const { data: summary } = useQuery({
    queryKey: ['alerts', 'summary'],
    queryFn: () => alertsApi.summary(),
  });

  const { data: alerts, isLoading } = useQuery({
    queryKey: ['alerts', severityFilter, stateFilter, typeFilter, page],
    queryFn: () => alertsApi.list({
      severity: (severityFilter || undefined) as AlertListParams['severity'],
      state: (stateFilter || undefined) as AlertListParams['state'],
      type: (typeFilter || undefined) as AlertListParams['type'],
      page,
      per_page: 25,
    }),
  });

  const [actionError, setActionError] = useState<string | null>(null);

  // assigned_to and resolution are sent as empty payloads until
  // prompting for input is built; the backend treats both as optional.
  const acknowledge = useAlertAction((id) => alertsApi.acknowledge(id), setActionError);
  const investigate = useAlertAction((id) => alertsApi.investigate(id), setActionError);
  const resolve = useAlertAction((id) => alertsApi.resolve(id), setActionError);
  const dismiss = useAlertAction((id) => alertsApi.dismiss(id), setActionError);
  const escalate = useAlertAction((id) => alertsApi.escalate(id), setActionError);

  const actions = { acknowledge, investigate, resolve, dismiss, escalate };

  const isRowBusy = (alertId: string) =>
    Object.values(actions).some(
      (mutation) => mutation.isPending && mutation.variables === alertId,
    );

  const columns: ColumnDef<AlertType>[] = [
    { key: 'severity', title: 'Severity', sortable: true, render: (a) => <StatusBadge status={a.severity} /> },
    { key: 'type', title: 'Type', sortable: true, render: (a) => a.type.replace(/_/g, ' ') },
    {
      // FR-115: number of triggers merged into this alert; hidden
      // until the backend emits occurrence_count.
      key: 'occurrences',
      title: 'Occurrences',
      sortable: true,
      render: (a) => (a.occurrence_count ?? 0) > 1
        ? <StatusBadge status="escalated" label={`×${a.occurrence_count}`} variant="info" />
        : '—',
    },
    { key: 'description', title: 'Description', render: (a) => a.description },
    { key: 'agents', title: 'Agents', render: (a) => a.affected_agents?.length ?? 0 },
    {
      key: 'state',
      title: 'State',
      sortable: true,
      render: (a) => (
        <span style={{ display: 'inline-flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
          <StatusBadge status={a.state} />
          {(a.escalation_count ?? 0) > 0 && (
            <StatusBadge status="escalated" label={`Escalated ×${a.escalation_count}`} variant="warning" />
          )}
          {/* FR-049: auto-resolved alerts are marked as such; a
              terminal alert is never reopened by a later trigger. */}
          {a.auto_resolved && a.state === 'resolved' && (
            <StatusBadge status="auto_resolved" label="Auto-resolved" variant="info" />
          )}
        </span>
      ),
    },
    { key: 'created', title: 'Created', sortable: true, render: (a) => fmtTs(a.created_timestamp) },
    // FR-115: timestamp of the most recent merged trigger; the backend
    // does not emit the field yet, so sort/filter tolerate its absence.
    {
      key: 'last_seen',
      title: 'Last Seen',
      sortable: true,
      render: (a) => (a.last_seen_timestamp ? fmtTs(a.last_seen_timestamp) : '—'),
    },
    // FR-115: originating trigger of the alert generation flow.
    { key: 'source', title: 'Source', sortable: true, render: (a) => <StatusBadge status="source" label={a.source} variant="info" /> },
    // SR-003: alert lifecycle actions are Operator+ capabilities and
    // MUST NOT be rendered for viewers.
    ...(canWrite()
      ? [{
        key: 'actions',
        title: 'Actions',
        render: (a: AlertType) => (
          <span style={{ display: 'inline-flex', gap: '4px' }}>
            {(ROW_ACTIONS[a.state] ?? []).map((action) => (
              <Button
                key={action}
                variant="secondary"
                size="sm"
                isDisabled={isRowBusy(a.id)}
                onClick={() => actions[action].mutate(a.id)}
              >
                {ACTION_LABELS[action]}
              </Button>
            ))}
          </span>
        ),
      } satisfies ColumnDef<AlertType>]
      : []),
  ];

  return (
    <>
      <PageSection variant="default">
        <Title headingLevel="h1">Alerts</Title>
      </PageSection>
      <PageSection>
        <Grid hasGutter>
          <GridItem span={3}>
            <KpiCard
              title="Critical"
              value={summary?.critical ?? '—'}
              variant="danger"
              linkTo="alerts"
              linkOptions={{ severity: 'critical' }}
            />
          </GridItem>
          <GridItem span={3}>
            <KpiCard
              title="Warnings"
              value={summary?.warnings ?? '—'}
              variant="warning"
              linkTo="alerts"
              linkOptions={{ severity: 'warning' }}
            />
          </GridItem>
          <GridItem span={3}>
            <KpiCard
              title="Info"
              value={summary?.info ?? '—'}
              variant="default"
              linkTo="alerts"
              linkOptions={{ severity: 'info' }}
            />
          </GridItem>
          <GridItem span={3}>
            <KpiCard title="Active" value={summary?.active_alerts ?? '—'} />
          </GridItem>
        </Grid>
      </PageSection>
      <PageSection>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <FormSelect
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(_event, value) => setFilter('severity', value)}
            style={{ width: '160px' }}
          >
            {SEVERITY_OPTIONS.map((o) => (
              <FormSelectOption key={o.value} value={o.value} label={o.label} />
            ))}
          </FormSelect>
          <FormSelect
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(_event, value) => setFilter('state', value)}
            style={{ width: '160px' }}
          >
            {STATE_OPTIONS.map((o) => (
              <FormSelectOption key={o.value} value={o.value} label={o.label} />
            ))}
          </FormSelect>
          <FormSelect
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(_event, value) => setFilter('type', value)}
            style={{ width: '180px' }}
          >
            {TYPE_OPTIONS.map((o) => (
              <FormSelectOption key={o.value} value={o.value} label={o.label} />
            ))}
          </FormSelect>
          <Button variant="secondary" onClick={() => cockpit.location.go(['alerts'])}>
            Show All Alerts
          </Button>
        </div>
      </PageSection>
      {actionError && (
        <PageSection>
          <Alert
            variant="danger"
            title={actionError}
            actionClose={<Button variant="plain" aria-label="Dismiss error" onClick={() => setActionError(null)}>×</Button>}
          />
        </PageSection>
      )}
      <PageSection>
        {isLoading ? (
          <span>Loading alerts...</span>
        ) : (
          <DataTable
            columns={columns}
            items={alerts?.items ?? []}
            totalItems={alerts?.total_items}
            page={page}
            onPageChange={setPage}
            keyExtractor={(a) => a.id}
          />
        )}
      </PageSection>
    </>
  );
}
