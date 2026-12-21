import { Modal, ModalFooter, Button } from '@patternfly/react-core';
import type { ReactNode } from 'react';

interface ConfirmDialogProps {
    title: string;
    message: ReactNode;
    /**
     * Optional extra dialog content rendered between the message and
     * the action buttons — e.g. the FR-109 chained-delete checkbox.
     * Callers own the state of anything rendered here.
     */
    children?: ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * Explicit confirmation for destructive actions (FR-105). Rendered as a
 * modal dialog so the request is never issued until the user confirms.
 */
export function ConfirmDialog({
  title,
  message,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      isOpen
      variant="small"
      aria-label={title}
      onClose={onCancel}
    >
      <div>{message}</div>
      {children ? <div style={{ marginTop: '16px' }}>{children}</div> : null}
      <ModalFooter>
        <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
