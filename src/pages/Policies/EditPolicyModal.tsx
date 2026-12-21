import { useState } from 'react';
import {
  Modal, ModalFooter, Button, Form, FormGroup, TextArea, Alert, AlertVariant,
} from '@patternfly/react-core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { policiesApi } from '@/api/policies';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToasts } from '@/components/notifications/ToastContext';
import type { Policy, PolicyChange } from '@/types';

const STAGE_FAILED_MESSAGE =
  'Staging the policy change failed. Check the backend connection and try again.';
const APPROVE_FAILED_MESSAGE =
  'Approving the policy change failed. The change remains staged as pending approval.';

interface EditPolicyModalProps {
    policy: Policy;
    onCancel: () => void;
    /** Called after the change was applied or explicitly left pending. */
    onDone: () => void;
}

/**
 * FR-034: edit-and-approve flow (Admin only). Submitting stages the
 * new content via PUT /api/policies/:id (status `pending_approval`);
 * the same Admin may then self-approve it via
 * POST /api/policies/changes/:id/approve, which applies the staged
 * content and bumps the policy version.
 */
export function EditPolicyModal({ policy, onCancel, onDone }: EditPolicyModalProps) {
  const queryClient = useQueryClient();
  const { showAppToast } = useToasts();

  const [content, setContent] = useState(policy.content ?? '');
  const [validationError, setValidationError] = useState('');
  const [stagedChange, setStagedChange] = useState<PolicyChange | null>(null);

  const stageMutation = useMutation({
    mutationFn: () => policiesApi.update(policy.id, { content }),
    onSuccess: (change) => setStagedChange(change),
    onError: (error: unknown) => {
      showAppToast({
        title: 'Failed to stage policy change',
        message: error instanceof Error && error.message ? error.message : STAGE_FAILED_MESSAGE,
        level: 'error',
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (changeId: string) => policiesApi.approveChange(changeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['policies'] });
      showAppToast({
        title: 'Change applied',
        message: `Policy "${policy.name}" was updated to version ${stagedChange?.proposed_version ?? ''}.`,
        level: 'success',
      });
      onDone();
    },
    onError: (error: unknown) => {
      showAppToast({
        title: 'Failed to approve policy change',
        message: error instanceof Error && error.message ? error.message : APPROVE_FAILED_MESSAGE,
        level: 'error',
      });
    },
  });

  if (stagedChange) {
    return (
      <ConfirmDialog
        title="Approve policy change"
        message={
          <>
            The change for policy &quot;{policy.name}&quot; is staged
            (version {stagedChange.previous_version} → {stagedChange.proposed_version}).
            Approve and apply it now?
          </>
        }
        confirmLabel={approveMutation.isPending ? 'Approving...' : 'Approve & apply'}
        cancelLabel="Keep pending"
        onConfirm={() => approveMutation.mutate(stagedChange.id)}
        onCancel={() => {
          showAppToast({
            title: 'Change staged',
            message: `The change for policy "${policy.name}" remains pending approval.`,
            level: 'success',
          });
          onDone();
        }}
      />
    );
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim()) {
      setValidationError('Policy content must not be empty.');
      return;
    }
    setValidationError('');
    stageMutation.mutate();
  };

  return (
    <Modal
      title={`Edit Policy: ${policy.name}`}
      isOpen
      aria-label={`Edit policy ${policy.name}`}
      onClose={onCancel}
    >
      <Form onSubmit={handleSubmit} aria-label={`Edit policy ${policy.name}`}>
        <FormGroup label={`Content * (version ${policy.version})`} fieldId="policy-edit-content">
          <TextArea
            id="policy-edit-content"
            rows={14}
            value={content}
            onChange={(_event, value) => setContent(value)}
            aria-label="Policy content"
            style={{ fontFamily: 'var(--pf-t--global--font--family--mono)' }}
          />
        </FormGroup>
        {validationError && (
          <Alert variant={AlertVariant.danger} title={validationError} isInline />
        )}
        <ModalFooter>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            isDisabled={stageMutation.isPending}
          >
            {stageMutation.isPending ? 'Staging...' : 'Submit Change'}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
}
