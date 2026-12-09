import { useMemo } from 'react';
import { PageSection, Title, ToggleGroup, ToggleGroupItem } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';
import { performanceApi } from '@/api/performance';
import { settingsApi, type KeylimeSettings } from '@/api/settings';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useVisualizationStore } from '@/store/visualizationStore';
import { detectEnvMode, type EnvMode } from '@/utils/envMode';
import { TopologyView } from './TopologyView';
import type { IntegrationService } from '@/types';

interface IntegrationResult {
    services: IntegrationService[];
    backendLatencyMs: number;
}

const COLUMNS: ColumnDef<IntegrationService>[] = [
  { key: 'name', title: 'Service', render: (s) => s.name },
  { key: 'endpoint', title: 'Endpoint', render: (s) => s.endpoint },
  { key: 'status', title: 'Status', render: (s) => <StatusBadge status={s.status} /> },
  { key: 'latency', title: 'Latency', render: (s) => s.latency_ms != null ? `${s.latency_ms} ms` : '—' },
];

export function Integrations() {
  const viewMode = useVisualizationStore((s) => s.integrationsViewMode);
  const setViewMode = useVisualizationStore((s) => s.setIntegrationsViewMode);

  const { data, isError: backendDown, fetchStatus } = useQuery<IntegrationResult>({
    queryKey: ['integrations', 'status'],
    queryFn: async () => {
      const start = performance.now();
      const services = await performanceApi.integrations();
      const backendLatencyMs = Math.round(performance.now() - start);
      return { services, backendLatencyMs };
    },
    refetchInterval: 10_000,
    retry: false,
  });

  // FR-074/FR-086: derive the active environment mode from the saved
  // verifier/registrar URLs; unavailable settings fall back to
  // production (the safest assumption for the SSH action gate).
  const { data: keylimeSettings } = useQuery<KeylimeSettings>({
    queryKey: ['settings', 'keylime'],
    queryFn: () => settingsApi.getKeylime(),
    retry: false,
  });

  const envMode: EnvMode = useMemo(() => {
    if (!keylimeSettings) return 'production';
    return detectEnvMode(keylimeSettings.verifier_url, keylimeSettings.registrar_url);
  }, [keylimeSettings]);

  const allServices: IntegrationService[] = useMemo(() => {
    const backendEntry: IntegrationService = {
      name: 'keylime-webtool-backend',
      endpoint: 'http://127.0.0.1:8080',
      status: backendDown ? 'DOWN' as IntegrationService['status'] : 'UP' as IntegrationService['status'],
      latency_ms: data?.backendLatencyMs,
    };
    if (backendDown || fetchStatus === 'fetching') {
      return [backendEntry];
    }
    return [backendEntry, ...(data?.services ?? [])];
  }, [data, backendDown, fetchStatus]);

  const backendService = allServices[0] ?? null;

  return (
    <>
      <PageSection variant="default">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <Title headingLevel="h1">Integrations</Title>
          <ToggleGroup aria-label="View mode">
            <ToggleGroupItem
              text="List View"
              buttonId="integrations-view-list"
              isSelected={viewMode === 'list'}
              onChange={() => setViewMode('list')}
            />
            <ToggleGroupItem
              text="Topology View"
              buttonId="integrations-view-topology"
              isSelected={viewMode === 'topology'}
              onChange={() => setViewMode('topology')}
            />
          </ToggleGroup>
        </div>
      </PageSection>
      <PageSection>
        {viewMode === 'topology' ? (
          <TopologyView
            backendService={backendService}
            services={data?.services ?? []}
            backendUp={!backendDown}
            envMode={envMode}
          />
        ) : (
          <DataTable
            columns={COLUMNS}
            items={allServices}
            keyExtractor={(s) => s.name}
          />
        )}
      </PageSection>
    </>
  );
}
