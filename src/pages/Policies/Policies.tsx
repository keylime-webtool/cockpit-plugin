import { useMemo, useState } from 'react';
import { PageSection, Title, Button, TextInput } from '@patternfly/react-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { policiesApi } from '@/api/policies';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { useToasts } from '@/components/notifications/ToastContext';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type ColumnDef } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Policy } from '@/types';
import { PolicyFormModal } from './PolicyFormModal';
import { EditPolicyModal } from './EditPolicyModal';
import { PolicyHistoryModal } from './PolicyHistoryModal';

export function formatKind(kind: string): string {
  switch (kind) {
  case 'ima': return 'IMA';
  case 'measured_boot': return 'Measured Boot';
  default: return kind;
  }
}

const LIST_FAILED_MESSAGE = 'Failed to load policies. Check the backend connection and retry.';
const DELETE_FAILED_MESSAGE = 'Deleting the policy failed. Check the backend connection and try again.';

type ComposerState =
  | { view: 'none' }
  | { view: 'form'; mode: 'create' | 'import' }
  | { view: 'edit'; policy: Policy }
  | { view: 'history'; policy: Policy }
  | { view: 'delete'; policy: Policy };

export function Policies() {
  const isAdmin = useCockpitAuth((s) => s.isAdmin);
  const queryClient = useQueryClient();
  const { showAppToast } = useToasts();
  const [search, setSearch] = useState('');
  const [composer, setComposer] = useState<ComposerState>({ view: 'none' });

  const { data: policies, isLoading, isError, error } = useQuery({
    queryKey: ['policies'],
    queryFn: () => policiesApi.list(),
  });

  const deleteMutation = useMutation({
    mutationFn: (policyId: string) => policiesApi.delete(policyId),
    onSuccess: (_result, policyId) => {
      void queryClient.invalidateQueries({ queryKey: ['policies'] });
      setComposer({ view: 'none' });
      // FR-042: surface the backend audit result of the mutation.
      showAppToast({
        title: 'Policy deleted',
        message: `Policy ${policyId} was deleted from Keylime.`,
        level: 'success',
      });
    },
    onError: (deleteError: unknown) => {
      setComposer({ view: 'none' });
      showAppToast({
        title: 'Failed to delete policy',
        message: deleteError instanceof Error && deleteError.message
          ? deleteError.message
          : DELETE_FAILED_MESSAGE,
        level: 'error',
      });
    },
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

  const columns = useMemo(() => {
    const base: ColumnDef<Policy>[] = [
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
      { key: 'updated_at', title: 'Last Updated', sortable: true, render: (p) => p.updated_at },
      {
        // FR-035: the version history (with diff) is read-only and
        // available to every role.
        key: 'history',
        title: 'History',
        render: (p) => (
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Version history of policy ${p.name}`}
            onClick={() => setComposer({ view: 'history', policy: p })}
          >
            History
          </Button>
        ),
      },
    ];
    // SR-003: policy create/edit/delete is Admin-only; the mutation
    // controls are hidden (not disabled) for Operator and Viewer.
    if (!isAdmin()) return base;
    return [...base, {
      key: 'actions',
      title: 'Actions',
      render: (p: Policy) => (
        <span style={{ display: 'inline-flex', gap: '4px' }}>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Edit policy ${p.name}`}
            onClick={() => setComposer({ view: 'edit', policy: p })}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            aria-label={`Delete policy ${p.name}`}
            onClick={() => setComposer({ view: 'delete', policy: p })}
          >
            Delete
          </Button>
        </span>
      ),
    } satisfies ColumnDef<Policy>];
  }, [isAdmin]);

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
          {/* FR-034: policy create/import is Admin-only (SR-003). */}
          {isAdmin() && (
            <>
              <Button variant="primary" onClick={() => setComposer({ view: 'form', mode: 'create' })}>
                New Policy
              </Button>
              <Button variant="secondary" onClick={() => setComposer({ view: 'form', mode: 'import' })}>
                Import
              </Button>
            </>
          )}
        </div>
      </PageSection>
      <PageSection>
        {isError ? (
          <div role="alert">
            {error instanceof Error && error.message ? error.message : LIST_FAILED_MESSAGE}
          </div>
        ) : isLoading ? (
          <span>Loading policies...</span>
        ) : (
          <DataTable
            columns={columns}
            items={items}
            keyExtractor={(p) => p.id}
          />
        )}
      </PageSection>

      {composer.view === 'form' && (
        <PolicyFormModal
          mode={composer.mode}
          onCancel={() => setComposer({ view: 'none' })}
          onCreated={() => setComposer({ view: 'none' })}
        />
      )}
      {composer.view === 'edit' && (
        <EditPolicyModal
          policy={composer.policy}
          onCancel={() => setComposer({ view: 'none' })}
          onDone={() => setComposer({ view: 'none' })}
        />
      )}
      {composer.view === 'history' && (
        <PolicyHistoryModal
          policy={composer.policy}
          onClose={() => setComposer({ view: 'none' })}
        />
      )}
      {composer.view === 'delete' && (
        <ConfirmDialog
          title="Delete policy?"
          message={
            <>
              This permanently deletes policy{' '}
              <strong>{composer.policy.name}</strong> from Keylime and stops it from
              being applied to any agent. This action is <strong>irreversible</strong>.
            </>
          }
          confirmLabel="Delete"
          destructive
          onCancel={() => setComposer({ view: 'none' })}
          onConfirm={() => deleteMutation.mutate(composer.policy.id)}
        />
      )}
    </>
  );
}
