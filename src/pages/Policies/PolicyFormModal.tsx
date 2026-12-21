import { useEffect, useRef, useState } from 'react';
import {
  Modal, ModalFooter, Button, Form, FormGroup,
  TextInput, FormSelect, FormSelectOption, TextArea, Alert, AlertVariant,
} from '@patternfly/react-core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { policiesApi, type CreatePolicyRequest } from '@/api/policies';
import { useToasts } from '@/components/notifications/ToastContext';
import type { PolicyKind } from '@/types';

const CREATE_FAILED_MESSAGE =
  'Creating the policy failed. Check the backend connection and try again.';

const KIND_OPTIONS: Array<{ value: PolicyKind; label: string }> = [
  { value: 'ima', label: 'IMA' },
  { value: 'measured_boot', label: 'Measured Boot' },
];

interface PolicyFormModalProps {
    /** `import` focuses the file picker; `create` focuses the name field. */
    mode: 'create' | 'import';
    onCancel: () => void;
    /** Called after the policy was created and the list refreshed. */
    onCreated: () => void;
}

/**
 * FR-034: create a policy (POST /api/policies, Admin only). The same
 * form serves "New Policy" and "Import": in import mode the file
 * picker is focused, and a picked `.txt`/`.json` file only populates
 * the (still editable) content field client-side until submit.
 */
export function PolicyFormModal({ mode, onCancel, onCreated }: PolicyFormModalProps) {
  const queryClient = useQueryClient();
  const { showAppToast } = useToasts();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<PolicyKind>('ima');
  const [content, setContent] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (mode === 'import') {
      fileInputRef.current?.focus();
    } else {
      nameInputRef.current?.focus();
    }
  }, [mode]);

  // FR-042: every mutation surfaces the backend audit result.
  const createMutation = useMutation({
    mutationFn: (data: CreatePolicyRequest) => policiesApi.create(data),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['policies'] });
      showAppToast({
        title: 'Policy created',
        message: `Policy "${created.name}" was created.`,
        level: 'success',
      });
      onCreated();
    },
    onError: (error: unknown) => {
      showAppToast({
        title: 'Failed to create policy',
        message: error instanceof Error && error.message ? error.message : CREATE_FAILED_MESSAGE,
        level: 'error',
      });
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setValidationError('Policy name is required.');
      return;
    }
    setValidationError('');
    createMutation.mutate({ name: name.trim(), kind, content });
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setContent(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  return (
    <Modal
      title={mode === 'import' ? 'Import Policy' : 'New Policy'}
      isOpen
      aria-label={mode === 'import' ? 'Import Policy' : 'New Policy'}
      onClose={onCancel}
    >
      <Form onSubmit={handleSubmit} aria-label="Create policy">
        <FormGroup label="Name" isRequired fieldId="policy-name">
          <TextInput
            id="policy-name"
            ref={nameInputRef}
            isRequired
            value={name}
            onChange={(_event, value) => setName(value)}
            placeholder="policy-name"
            aria-label="Policy name"
          />
        </FormGroup>
        <FormGroup label="Type" fieldId="policy-kind">
          <FormSelect
            id="policy-kind"
            value={kind}
            onChange={(_event, value) => setKind(value as PolicyKind)}
            aria-label="Policy type"
          >
            {KIND_OPTIONS.map((option) => (
              <FormSelectOption key={option.value} value={option.value} label={option.label} />
            ))}
          </FormSelect>
        </FormGroup>
        <FormGroup label="Upload from file (.txt / .json)" fieldId="policy-file">
          <input
            id="policy-file"
            ref={fileInputRef}
            type="file"
            accept=".txt,.json"
            onChange={handleFileSelected}
            aria-label="Policy content file"
          />
        </FormGroup>
        <FormGroup label="Content" isRequired fieldId="policy-content">
          <TextArea
            id="policy-content"
            rows={12}
            value={content}
            onChange={(_event, value) => setContent(value)}
            placeholder="Policy content"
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
            isDisabled={createMutation.isPending}
          >
            {createMutation.isPending ? 'Creating...' : 'Create Policy'}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
}
