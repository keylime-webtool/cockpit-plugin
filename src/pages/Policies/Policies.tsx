import { useMemo, useState } from 'react';
import { PageSection, Title, Button, TextInput } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';
import { policiesApi } from '@/api/policies';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Policy } from '@/types';

export function formatKind(kind: string): string {
  switch (kind) {
  case 'ima': return 'IMA';
  case 'measured_boot': return 'Measured Boot';
  default: return kind;
  }
}

const COLUMNS: ColumnDef<Policy>[] = [
  { key: 'name', title: 'Name', sortable: true, render: (p) => p.name },
  { key: 'kind', title: 'Type', render: (p) => <StatusBadge label={formatKind(p.kind)} variant="info" /> },
  {
    key: 'checksum',
    title: 'Checksum',
    render: (p) => (
      <span style={{ fontFamily: 'var(--pf-t--global--font--family--mono)', fontSize: '12px' }}>
        {p.checksum ? `${p.checksum.substring(0, 12)}...` : '—'}
      </span>
    ),
  },
  { key: 'assigned_agents', title: 'Assigned Agents', render: (p) => p.assigned_agents },
  { key: 'updated_at', title: 'Last Updated', render: (p) => p.updated_at },
];

export function Policies() {
  const canWrite = useCockpitAuth((s) => s.canWrite);
  const [search, setSearch] = useState('');

  const { data: policies, isLoading } = useQuery({
    queryKey: ['policies'],
    queryFn: () => policiesApi.list(),
  });

  // The endpoint ignores search params, so filtering is client-side
  // (and duplicated ids from the backend are deduplicated).
  const items = useMemo(() => {
    const raw = Array.isArray(policies) ? policies : [];
    const seen = new Set<string>();
    const unique = raw.filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    const normalizedSearch = search.trim().toLowerCase();
    if (!normalizedSearch) return unique;
    return unique.filter((p) => p.name.toLowerCase().includes(normalizedSearch));
  }, [policies, search]);

  return (
    <>
      <PageSection variant="default">
        <Title headingLevel="h1">Policies</Title>
      </PageSection>
      <PageSection>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <TextInput
            type="search"
            aria-label="Search policies"
            placeholder="Search policies..."
            value={search}
            onChange={(_event, value) => setSearch(value)}
            style={{ maxWidth: '320px' }}
          />
          {/* Policy management is Operator+ (SR-003); the backend
              serves Keylime-managed allowlists, so these remain
              placeholders until CRUD is wired. */}
          {canWrite() && (
            <>
              <Button variant="primary">New Policy</Button>
              <Button variant="secondary">Import</Button>
            </>
          )}
        </div>
      </PageSection>
      <PageSection>
        {isLoading ? (
          <span>Loading policies...</span>
        ) : (
          <DataTable
            columns={COLUMNS}
            items={items}
            keyExtractor={(p) => p.id}
          />
        )}
      </PageSection>
    </>
  );
}
