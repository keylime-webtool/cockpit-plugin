import { useCallback, useEffect, useMemo } from 'react';
import cockpit from 'cockpit';
import { useQuery } from '@tanstack/react-query';
import {
  PageSection, Title, Content, Grid, GridItem, Card, CardBody, CardTitle,
  FormSelect, FormSelectOption, Button, Bullseye, EmptyState,
  EmptyStateVariant, EmptyStateBody,
} from '@patternfly/react-core';
import { ChartPieIcon, SearchIcon } from '@patternfly/react-icons';
import { attestationsApi } from '@/api/attestations';
import { usePageLocation } from '@/hooks/usePageLocation';
import { KpiCard } from '@/components/common/KpiCard';
import { ListPagination } from '@/components/common/ListPagination';
import { StackedBarChart } from '@/components/common/StackedBarChart';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  useFormatTimestamp,
  useVisualizationStore,
  FAILURE_PAGE_SIZE_OPTIONS,
  DEFAULT_FAILURE_PAGE_SIZE,
  isFailurePageSizeOption,
} from '@/store/visualizationStore';
import { humanizeLabel } from '@/utils/humanize';
import type { AttestationResultFilter } from '@/types';

const ATTESTATION_SERIES = [
  { key: 'successful', label: 'Successful', color: '#3e8635' },
  { key: 'failed', label: 'Failed', color: '#c9190b' },
  { key: 'timed_out', label: 'Timed Out', color: '#f0ab00' },
];

function optionValue(options: Record<string, string | string[]>, key: string): string {
  const value = options[key];
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function normalizePage(raw: string): number {
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

/**
 * FR-111 precedence: an explicit page_size URL parameter wins, then the
 * persisted preference, then the compact 5-entry default.
 */
function normalizePageSize(raw: string, persisted: number): number {
  const parsed = Number(raw);
  if (isFailurePageSizeOption(parsed)) return parsed;
  return isFailurePageSizeOption(persisted) ? persisted : DEFAULT_FAILURE_PAGE_SIZE;
}

function normalizeResultFilter(raw: string): AttestationResultFilter | null {
  if (raw === 'failed' || raw === 'timed_out') return raw;
  return null;
}

function formatHour(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function Attestations() {
  const fmtTs = useFormatTimestamp();
  const location = usePageLocation();
  // FR-110/FR-111/FR-114: the URL is the single source of truth for the
  // result filter and the unified Failures list pagination, so the KPI
  // cards are mutually exclusive toggles and deep links/reloads restore
  // the exact view (FR-084). The page size falls back to the persisted
  // preference (FR-111) and then to the 5-entry default.
  const resultFilter = normalizeResultFilter(optionValue(location.options, 'result'));
  const page = normalizePage(optionValue(location.options, 'page'));
  const setFailureListPageSize = useVisualizationStore((s) => s.setFailureListPageSize);
  const persistedPageSize = useVisualizationStore((s) => s.failureListPageSize);
  const pageSize = normalizePageSize(optionValue(location.options, 'page_size'), persistedPageSize);

  const goToPage = useCallback((nextPage: number) => {
    const options: Record<string, string> = {};
    if (resultFilter) options.result = resultFilter;
    if (pageSize !== DEFAULT_FAILURE_PAGE_SIZE) options.page_size = String(pageSize);
    if (nextPage > 1) options.page = String(nextPage);
    cockpit.location.go(['attestations'], options);
  }, [resultFilter, pageSize]);

  const changePageSize = useCallback((nextPageSize: number) => {
    // FR-111 SHOULD: the selection persists across visits to the view.
    setFailureListPageSize(nextPageSize);
    const options: Record<string, string> = {};
    if (resultFilter) options.result = resultFilter;
    if (nextPageSize !== DEFAULT_FAILURE_PAGE_SIZE) options.page_size = String(nextPageSize);
    cockpit.location.go(['attestations'], options);
  }, [resultFilter, setFailureListPageSize]);

  const toggleResultFilter = useCallback((filter: AttestationResultFilter) => {
    const options: Record<string, string> = {};
    // Toggling the active card clears the filter; the two cards are
    // mutually exclusive because the URL holds a single result value.
    if (resultFilter !== filter) options.result = filter;
    if (pageSize !== DEFAULT_FAILURE_PAGE_SIZE) options.page_size = String(pageSize);
    cockpit.location.go(['attestations'], options);
  }, [resultFilter, pageSize]);

  // FR-113: clear the filter and reset the unified Failures list to
  // page 1, preserving the selected entries-per-page size.
  const clearResultFilter = useCallback(() => {
    const options: Record<string, string> = {};
    if (pageSize !== DEFAULT_FAILURE_PAGE_SIZE) options.page_size = String(pageSize);
    cockpit.location.go(['attestations'], options);
  }, [pageSize]);

  const { data: summary } = useQuery({
    queryKey: ['attestations', 'summary', '24h'],
    queryFn: () => attestationsApi.summary('24h'),
  });

  const { data: timeline } = useQuery({
    queryKey: ['attestations', 'timeline', '24h'],
    queryFn: () => attestationsApi.timeline('24h'),
  });

  // FR-114: the unified Failures list is the view's only failure data
  // source — one page at a time from the paginated failure list API
  // (FR-112), composed with the FR-110 result filter via `result`.
  const {
    data: failurePage,
    isLoading: failuresLoading,
    isError: failuresError,
  } = useQuery({
    queryKey: ['attestations', 'failures', '24h', resultFilter, page, pageSize],
    queryFn: () => attestationsApi.failures('24h', {
      page,
      page_size: pageSize,
      result: resultFilter ?? undefined,
    }),
  });

  const failureItems = useMemo(() => failurePage?.items ?? [], [failurePage]);

  // FR-111: a deep link can request a page past the end after the data
  // shrank; the backend still reports the correct totals, so jump to
  // the last valid page instead of leaving a blank list.
  useEffect(() => {
    if (!failurePage || failurePage.total_items === 0) return;
    if (failurePage.page > failurePage.total_pages) {
      goToPage(Math.max(1, failurePage.total_pages));
    }
  }, [failurePage, goToPage]);

  // FR-110: a result filter keeps only the matching series (red for
  // failed, orange for timed-out) in the hourly volume chart.
  const timelineSeries = useMemo(() => {
    if (resultFilter === 'failed') return ATTESTATION_SERIES.filter((s) => s.key === 'failed');
    if (resultFilter === 'timed_out') return ATTESTATION_SERIES.filter((s) => s.key === 'timed_out');
    return ATTESTATION_SERIES;
  }, [resultFilter]);

  return (
    <>
      <PageSection variant="default">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div>
            <Title headingLevel="h1">Attestation Analytics</Title>
            <Content component="p">Analyze attestation patterns, failures, and root causes</Content>
          </div>
          {/* FR-113: explicit reset at the top right, shown only while a
              result filter is active; kept out of the KPI grid so the
              card row alignment is unaffected. */}
          {resultFilter && (
            <Button variant="secondary" onClick={clearResultFilter}>
              Show All
            </Button>
          )}
        </div>
      </PageSection>
      <PageSection>
        <Grid hasGutter>
          <GridItem span={2}>
            <KpiCard
              title="Successful"
              value={summary?.total_successful ?? '—'}
              variant="success"
            />
          </GridItem>
          <GridItem span={2}>
            <KpiCard
              title="Failed"
              value={summary?.total_failed ?? '—'}
              variant="danger"
              active={resultFilter === 'failed'}
              onClick={() => toggleResultFilter('failed')}
            />
          </GridItem>
          <GridItem span={2}>
            <KpiCard
              title="Timed Out"
              value={summary?.total_timed_out ?? '—'}
              variant="warning"
              active={resultFilter === 'timed_out'}
              onClick={() => toggleResultFilter('timed_out')}
            />
          </GridItem>
          <GridItem span={3}>
            <KpiCard
              title="Avg Latency"
              value={summary?.average_latency_ms != null ? `${summary.average_latency_ms}ms` : '—'}
            />
          </GridItem>
          <GridItem span={3}>
            <KpiCard
              title="Success Rate"
              value={summary ? `${summary.success_rate === 100 ? '100.0' : summary.success_rate.toFixed(2)}%` : '—'}
              variant="success"
            />
          </GridItem>
        </Grid>
      </PageSection>
      <PageSection>
        <Grid hasGutter>
          <GridItem span={6}>
            <Card>
              <CardTitle>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '12px' }}>
                  <span>Failures</span>
                  <FormSelect
                    aria-label="Entries per page"
                    value={pageSize}
                    onChange={(_event, value) => changePageSize(Number(value))}
                    style={{ width: 'auto' }}
                  >
                    {FAILURE_PAGE_SIZE_OPTIONS.map((size) => (
                      <FormSelectOption key={size} value={size} label={`${size} / page`} />
                    ))}
                  </FormSelect>
                </div>
              </CardTitle>
              <CardBody>
                {failuresLoading ? (
                  <span>Loading failures...</span>
                ) : failuresError ? (
                  <div role="alert">
                    <p style={{ marginBottom: 4 }}>Failed to load failures</p>
                    <p style={{ color: 'var(--pf-t--global--color--status--danger--default)' }}>
                      Could not reach the Keylime services. Check Settings and Integrations.
                    </p>
                  </div>
                ) : failureItems.length > 0 ? (
                  <>
                    <ul style={{ listStyle: 'none', padding: 0 }}>
                      {failureItems.map((f, i) => (
                        <li
                          key={f.agent_id + i}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--pf-t--global--border--color--default)' }}
                        >
                          <div>
                            <div style={{ fontWeight: 500 }}>{humanizeLabel(f.failure_type)}</div>
                            <div style={{ fontSize: '12px', color: 'var(--pf-t--global--text--color--subtle)' }}>{f.detail ?? ''}</div>
                            {/* FR-082: agent UUID hyperlink on every
                                page of the list (FR-114). */}
                            <Button
                              variant="link"
                              isInline
                              style={{ fontSize: '11px', fontFamily: 'var(--pf-t--global--font--family--mono)' }}
                              onClick={() => cockpit.location.go(['agents', f.agent_id])}
                            >
                              {f.agent_id}
                            </Button>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontSize: '12px', color: 'var(--pf-t--global--text--color--subtle)' }}>
                              {fmtTs(f.timestamp)}
                            </span>
                            <StatusBadge status={f.severity} />
                          </div>
                        </li>
                      ))}
                    </ul>
                    {failurePage && (
                      <ListPagination
                        page={failurePage.page}
                        pageSize={failurePage.page_size}
                        totalItems={failurePage.total_items}
                        totalPages={failurePage.total_pages}
                        onPageChange={goToPage}
                        itemLabel="failures"
                      />
                    )}
                  </>
                ) : (
                  <EmptyState
                    variant={EmptyStateVariant.sm}
                    headingLevel="h3"
                    titleText="No failures for the selected period"
                    icon={ChartPieIcon}
                  >
                    <EmptyStateBody>Attestation failures appear here as they occur.</EmptyStateBody>
                  </EmptyState>
                )}
              </CardBody>
            </Card>
          </GridItem>
          <GridItem span={6}>
            {/* FR-024: the Hourly Volume panel fills the stretched row
                height as a flex column so its chart content centers
                vertically below the title. */}
            <Card style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <CardBody style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
                <StackedBarChart
                  title="Hourly Volume"
                  data={timeline ?? []}
                  labelKey="hour"
                  series={timelineSeries}
                  formatLabel={formatHour}
                />
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </PageSection>
      <PageSection>
        <Card>
          <CardTitle>Correlated Incidents</CardTitle>
          <CardBody>
            {/* Static placeholder: the incidents endpoints are not
                implemented by the backend yet, so this view never calls
                them (no polling, no error loop). */}
            <Bullseye>
              <EmptyState
                variant={EmptyStateVariant.sm}
                headingLevel="h3"
                titleText="Root cause analysis"
                icon={SearchIcon}
              >
                <EmptyStateBody>
                  Correlated failure incidents with suggested root causes and one-click policy
                  rollback. Not available yet: the backend incidents endpoint is not implemented.
                </EmptyStateBody>
              </EmptyState>
            </Bullseye>
          </CardBody>
        </Card>
      </PageSection>
    </>
  );
}
