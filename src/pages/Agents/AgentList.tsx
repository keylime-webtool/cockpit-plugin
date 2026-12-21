import cockpit from 'cockpit';
import {
  PageSection, Title, Content,
  Toolbar, ToolbarContent, ToolbarItem, ToolbarGroup,
  SearchInput, Button, Checkbox,
  Select, SelectOption, MenuToggleElement, MenuToggle,
} from '@patternfly/react-core';
import { Table, Thead, Tbody, Tr, Th, Td } from '@patternfly/react-table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { agentsApi, type BulkActionResult } from '@/api/agents';
import { StatusBadge } from '@/components/common/StatusBadge';
import { AgentStateDonut } from '@/components/common/AgentStateDonut';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToasts } from '@/components/notifications/ToastContext';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { RegistrationRemovalOption } from './RegistrationRemovalOption';

const STATE_OPTIONS = ['All states', 'PASS', 'FAIL', 'TIMEOUT'];
const MODE_OPTIONS = ['All modes', 'Push', 'Pull'];

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function backendErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

interface BulkDeleteVariables {
  ids: string[];
  removeRegistration: boolean;
}

export function AgentList() {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All states');
  const [modeFilter, setModeFilter] = useState('All modes');
  const [stateOpen, setStateOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  // FR-016/FR-109: bulk selection state for the Admin bulk toolbar.
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkRemoveRegistration, setBulkRemoveRegistration] = useState(false);

  const isAdmin = useCockpitAuth((s) => s.isAdmin);
  const queryClient = useQueryClient();
  const { showAppToast } = useToasts();

  const { data } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.list({ per_page: 50 }),
  });

  const filtered = useMemo(() => {
    let items = data?.items ?? [];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(a =>
        a.id.toLowerCase().includes(q) || a.ip.includes(q)
      );
    }
    if (stateFilter !== 'All states') {
      items = items.filter(a => a.state === stateFilter);
    }
    if (modeFilter !== 'All modes') {
      items = items.filter(a => a.attestation_mode === modeFilter);
    }
    return items;
  }, [data, search, stateFilter, modeFilter]);

  const allAgents = data?.items ?? [];

  const bulkDeleteMutation = useMutation({
    mutationFn: ({ ids, removeRegistration }: BulkDeleteVariables) =>
      removeRegistration
        ? agentsApi.bulkAction(ids, 'delete', { remove_registration: true })
        : agentsApi.bulkAction(ids, 'delete'),
    onSuccess: (result, { ids, removeRegistration }) => {
      void queryClient.invalidateQueries({ queryKey: ['agents'] });
      setConfirmBulkDelete(false);
      setSelectedIds([]);
      announceBulkDeleteOutcome(result, ids, removeRegistration);
    },
    onError: (error: unknown) => {
      setConfirmBulkDelete(false);
      showAppToast({
        title: 'Bulk delete failed',
        message: backendErrorMessage(error, 'The agents could not be deleted.'),
        level: 'error',
      });
    },
  });

  /**
   * FR-016/FR-109: plain success summary, or the FR-016 partial-failure
   * pattern ("N succeeded, M failed" + per-agent reasons) when the
   * chained Registrar step failed for part of the selection. The
   * Verifier deletions are never rolled back. When the backend does
   * not report the chained step (pre-FR-109 build), the success
   * message never claims a removal that was not confirmed.
   */
  function announceBulkDeleteOutcome(
    result: BulkActionResult | undefined,
    ids: string[],
    removeRegistration: boolean,
  ) {
    const registration = removeRegistration ? result?.registration : undefined;
    if (registration && registration.failed > 0) {
      const reasons = registration.failures.map((failure) => `${failure.agent_id}: ${failure.reason}`).join('; ');
      showAppToast({
        title: 'Registrar registrations not fully removed',
        message: `Registrar registration removal: ${registration.succeeded} succeeded, ${registration.failed} failed. ${reasons}`,
        level: 'warning',
      });
      return;
    }
    const registrationsRemoved = registration != null && registration.failed === 0;
    showAppToast({
      title: 'Agents deleted',
      message: registrationsRemoved
        ? `${ids.length} agent${ids.length === 1 ? '' : 's'} removed from the Keylime Verifier and ${ids.length === 1 ? 'its registration was' : 'their registrations were'} removed from the Registrar.`
        : `${ids.length} agent${ids.length === 1 ? '' : 's'} removed from the Keylime Verifier.`,
      level: 'success',
    });
  }

  function openBulkDeleteDialog() {
    // FR-109: the chained option is never pre-checked.
    setBulkRemoveRegistration(false);
    setConfirmBulkDelete(true);
  }

  const allFilteredSelected = filtered.length > 0
    && filtered.every((agent) => selectedIds.includes(agent.id));

  const toggleSelectAllFiltered = (checked: boolean) => {
    setSelectedIds(checked ? filtered.map((agent) => agent.id) : []);
  };

  const toggleSelectAgent = (agentId: string, checked: boolean) => {
    setSelectedIds((current) =>
      checked ? [...current, agentId] : current.filter((id) => id !== agentId));
  };

  return (
    <>
      <PageSection variant="default">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <Title headingLevel="h1">Agents</Title>
            <Content component="p">Manage and monitor Keylime agents across your fleet</Content>
          </div>
          <Button variant="secondary" onClick={() => { setSearch(''); setStateFilter('All states'); setModeFilter('All modes'); }}>
                        Show All Agents
          </Button>
        </div>
      </PageSection>
      <PageSection>
        <Toolbar>
          <ToolbarContent>
            <ToolbarItem style={{ flex: 1 }}>
              <SearchInput
                placeholder="Search by UUID, hostname, or IP..."
                value={search}
                onChange={(_e, val) => setSearch(val)}
                onClear={() => setSearch('')}
              />
            </ToolbarItem>
            <ToolbarGroup>
              <ToolbarItem>
                <Select
                  isOpen={stateOpen}
                  selected={stateFilter}
                  onSelect={(_e, val) => { setStateFilter(val as string); setStateOpen(false); }}
                  onOpenChange={setStateOpen}
                  toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
                    <MenuToggle ref={toggleRef} onClick={() => setStateOpen(!stateOpen)} isExpanded={stateOpen}>
                      {stateFilter}
                    </MenuToggle>
                  )}
                >
                  {STATE_OPTIONS.map(o => <SelectOption key={o} value={o}>{o}</SelectOption>)}
                </Select>
              </ToolbarItem>
              <ToolbarItem>
                <Select
                  isOpen={modeOpen}
                  selected={modeFilter}
                  onSelect={(_e, val) => { setModeFilter(val as string); setModeOpen(false); }}
                  onOpenChange={setModeOpen}
                  toggle={(toggleRef: React.Ref<MenuToggleElement>) => (
                    <MenuToggle ref={toggleRef} onClick={() => setModeOpen(!modeOpen)} isExpanded={modeOpen}>
                      {modeFilter}
                    </MenuToggle>
                  )}
                >
                  {MODE_OPTIONS.map(o => <SelectOption key={o} value={o}>{o}</SelectOption>)}
                </Select>
              </ToolbarItem>
            </ToolbarGroup>
          </ToolbarContent>
        </Toolbar>

        {/* FR-016/FR-019/FR-109: the bulk toolbar offers Delete only,
            which is Admin-only (SR-003); Operator bulk actions
            (Reactivate, Stop, Reassign Policy, Export) are spec'd
            follow-ups, so checkboxes appear only for Admins. */}
        {isAdmin() && (
          <div
            aria-label="Bulk actions"
            style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '8px' }}
          >
            <span style={{ fontSize: '14px', color: 'var(--pf-t--global--text--color--subtle)' }}>
              {selectedIds.length} agent{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <Button
              variant="danger"
              onClick={openBulkDeleteDialog}
              isAriaDisabled={selectedIds.length === 0 || bulkDeleteMutation.isPending}
            >
              Delete
            </Button>
          </div>
        )}

        <Table aria-label="Agents table" variant="compact">
          <Thead>
            <Tr>
              {isAdmin() && (
                <Th>
                  <Checkbox
                    id="select-all-agents"
                    aria-label="Select all agents"
                    isChecked={allFilteredSelected}
                    isDisabled={filtered.length === 0}
                    onChange={(_event, checked) => toggleSelectAllFiltered(checked)}
                  />
                </Th>
              )}
              <Th>Agent ID</Th>
              <Th>IP:Port</Th>
              <Th>Mode</Th>
              <Th>State</Th>
              <Th>Last Attestation</Th>
              <Th>Failures</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filtered.map(agent => (
              <Tr key={agent.id}>
                {isAdmin() && (
                  <Td>
                    <Checkbox
                      id={`select-agent-${agent.id}`}
                      aria-label={`Select agent ${agent.id}`}
                      isChecked={selectedIds.includes(agent.id)}
                      onChange={(_event, checked) => toggleSelectAgent(agent.id, checked)}
                    />
                  </Td>
                )}
                <Td dataLabel="Agent ID">
                  <Button
                    variant="link"
                    isInline
                    onClick={() => cockpit.location.go(['agents', agent.id])}
                  >
                    {agent.id}
                  </Button>
                </Td>
                <Td dataLabel="IP:Port">{agent.ip}:{agent.port}</Td>
                <Td dataLabel="Mode">{agent.attestation_mode}</Td>
                <Td dataLabel="State"><StatusBadge status={agent.state} /></Td>
                <Td dataLabel="Last Attestation">{formatDate(agent.last_attestation)}</Td>
                <Td dataLabel="Failures">{agent.failure_count}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>

        {confirmBulkDelete && (
          <ConfirmDialog
            title="Delete selected agents?"
            message={
              <>
                This permanently removes{' '}
                <strong>
                  {selectedIds.length} agent{selectedIds.length === 1 ? '' : 's'}
                </strong>{' '}
                from the Keylime Verifier. The selected agents disappear from the fleet.
                This action is <strong>irreversible</strong>.
              </>
            }
            confirmLabel="Delete"
            destructive
            onCancel={() => setConfirmBulkDelete(false)}
            onConfirm={() =>
              bulkDeleteMutation.mutate({
                ids: selectedIds,
                removeRegistration: bulkRemoveRegistration,
              })
            }
          >
            <RegistrationRemovalOption
              checked={bulkRemoveRegistration}
              onChange={setBulkRemoveRegistration}
            />
          </ConfirmDialog>
        )}

        <AgentStateDonut agents={allAgents} />
      </PageSection>
    </>
  );
}
