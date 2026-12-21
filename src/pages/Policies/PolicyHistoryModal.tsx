import { useState } from 'react';
import {
  Modal, ModalFooter, Button, FormSelect, FormSelectOption,
  Card, CardBody, CardTitle, Alert, AlertVariant,
} from '@patternfly/react-core';
import { Table, Thead, Tbody, Tr, Th, Td } from '@patternfly/react-table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { policiesApi } from '@/api/policies';
import { useToasts } from '@/components/notifications/ToastContext';
import { useCockpitAuth } from '@/store/cockpitAuth';
import type { Policy } from '@/types';

const VERSIONS_FAILED_MESSAGE = 'Failed to load the policy version history.';
const DIFF_FAILED_MESSAGE = 'Failed to compute the version diff.';
const ROLLBACK_FAILED_MESSAGE = 'Rolling back the policy failed. The policy is unchanged.';

interface PolicyHistoryModalProps {
    policy: Policy;
    onClose: () => void;
}

/**
 * FR-035: version history of a policy. The history and the
 * side-by-side diff of any two versions are read-only (all roles);
 * rolling back to a version is a mutation and therefore Admin-only
 * (SR-003), confirmed through the standard ConfirmDialog flow.
 */
export function PolicyHistoryModal({ policy, onClose }: PolicyHistoryModalProps) {
  const queryClient = useQueryClient();
  const { showAppToast } = useToasts();
  const isAdmin = useCockpitAuth((s) => s.isAdmin);
  const [fromVersion, setFromVersion] = useState<number | null>(null);
  const [toVersion, setToVersion] = useState<number | null>(null);
  const [confirmRollback, setConfirmRollback] = useState<number | null>(null);

  const { data: versions, isError: versionsError } = useQuery({
    queryKey: ['policies', policy.id, 'versions'],
    queryFn: () => policiesApi.versions(policy.id),
  });

  const history = [...(versions ?? [])].sort((a, b) => b.version - a.version);
  const versionNumbers = history.map((v) => v.version);
  const from = fromVersion ?? versionNumbers[versionNumbers.length - 1] ?? policy.version;
  const to = toVersion ?? versionNumbers[0] ?? policy.version;

  const diffQuery = useQuery({
    queryKey: ['policies', policy.id, 'diff', from, to],
    queryFn: () => policiesApi.diff(policy.id, from, to),
    enabled: from !== to,
  });

  const rollbackMutation = useMutation({
    mutationFn: (version: number) => policiesApi.rollback(policy.id, version),
    onSuccess: (restored) => {
      void queryClient.invalidateQueries({ queryKey: ['policies'] });
      showAppToast({
        title: 'Policy rolled back',
        message: `Policy "${policy.name}" was rolled back to version ${restored.version}.`,
        level: 'success',
      });
      onClose();
    },
    onError: (error: unknown) => {
      showAppToast({
        title: 'Rollback failed',
        message: error instanceof Error && error.message ? error.message : ROLLBACK_FAILED_MESSAGE,
        level: 'error',
      });
    },
  });

  const handleRollback = (version: number) => {
    if (version === policy.version) return;
    setConfirmRollback(version);
  };

  const submitRollback = () => {
    if (confirmRollback == null) return;
    rollbackMutation.mutate(confirmRollback);
    setConfirmRollback(null);
  };

  return (
    <Modal
      title={`Version History: ${policy.name}`}
      isOpen
      variant="medium"
      aria-label={`Version history of policy ${policy.name}`}
      onClose={onClose}
    >
      {versionsError ? (
        <Alert variant={AlertVariant.danger} title={VERSIONS_FAILED_MESSAGE} isInline />
      ) : (
        <>
          <Table aria-label="Policy versions" variant="compact">
            <Thead>
              <Tr>
                <Th>Version</Th>
                <Th>Last Updated</Th>
                <Th>Updated By</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {history.map((version) => (
                <Tr key={version.version}>
                  <Td dataLabel="Version">{version.version}{version.version === policy.version ? ' (current)' : ''}</Td>
                  <Td dataLabel="Last Updated">{version.updated_at}</Td>
                  <Td dataLabel="Updated By">{version.updated_by}</Td>
                  <Td dataLabel="Actions">
                    {isAdmin() && version.version !== policy.version && (
                      <Button
                        variant="secondary"
                        size="sm"
                        isDisabled={rollbackMutation.isPending}
                        onClick={() => handleRollback(version.version)}
                      >
                        Roll Back
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>

          <Card style={{ marginTop: 'var(--pf-t--global--spacer--md)' }}>
            <CardTitle>Version Diff (FR-035)</CardTitle>
            <CardBody>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <FormSelect
                  aria-label="From version"
                  value={from}
                  onChange={(_event, value) => setFromVersion(Number(value))}
                  style={{ width: 'auto' }}
                >
                  {versionNumbers.map((v) => (
                    <FormSelectOption key={v} value={v} label={`v${v}`} />
                  ))}
                </FormSelect>
                <span>→</span>
                <FormSelect
                  aria-label="To version"
                  value={to}
                  onChange={(_event, value) => setToVersion(Number(value))}
                  style={{ width: 'auto' }}
                >
                  {versionNumbers.map((v) => (
                    <FormSelectOption key={v} value={v} label={`v${v}`} />
                  ))}
                </FormSelect>
              </div>
              {from === to ? (
                <p style={{ marginTop: '8px' }}>Select two different versions to compare.</p>
              ) : diffQuery.isError ? (
                <Alert
                  variant={AlertVariant.danger}
                  title={DIFF_FAILED_MESSAGE}
                  isInline
                  style={{ marginTop: '8px' }}
                />
              ) : diffQuery.data ? (
                <pre
                  aria-label="Version diff"
                  style={{
                    marginTop: '8px',
                    padding: '12px',
                    background: 'var(--pf-t--global--background--color--secondary--default)',
                    fontFamily: 'var(--pf-t--global--font--family--mono)',
                    fontSize: '12px',
                    overflowX: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {diffQuery.data}
                </pre>
              ) : null}
            </CardBody>
          </Card>
        </>
      )}
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
      {confirmRollback != null && (
        <ConfirmRollbackDialog
          policyName={policy.name}
          version={confirmRollback}
          onConfirm={submitRollback}
          onCancel={() => setConfirmRollback(null)}
        />
      )}
    </Modal>
  );
}

function ConfirmRollbackDialog({ policyName, version, onConfirm, onCancel }: {
  policyName: string;
  version: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title="Roll back policy?"
      isOpen
      variant="small"
      aria-label="Roll back policy"
      onClose={onCancel}
    >
      <p>
        Roll back policy &quot;{policyName}&quot; to version {version}? The policy content
        is replaced with the version-{version} snapshot and the rollback is recorded in
        the audit log (FR-042).
      </p>
      <ModalFooter>
        <Button variant="danger" onClick={onConfirm}>
          Roll Back
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </ModalFooter>
    </Modal>
  );
}
