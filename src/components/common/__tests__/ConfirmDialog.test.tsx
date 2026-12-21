import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ConfirmDialog } from '../ConfirmDialog';

describe('ConfirmDialog', () => {
  it('renders the title and message and is a labelled dialog (FR-105)', () => {
    render(
      <ConfirmDialog
        title="Delete agent?"
        message="This action is irreversible."
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Delete agent?' })).toBeInTheDocument();
    expect(screen.getByText('This action is irreversible.')).toBeInTheDocument();
  });

  it('renders extra dialog content (the FR-109 chained-delete checkbox)', () => {
    render(
      <ConfirmDialog
        title="Delete agent?"
        message="This action is irreversible."
        onConfirm={() => {}}
        onCancel={() => {}}
      >
        <div>chained option</div>
      </ConfirmDialog>,
    );

    expect(screen.getByText('chained option')).toBeInTheDocument();
  });

  it('confirms with the default labels', () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog title="Title" message="Message" onConfirm={onConfirm} onCancel={() => {}} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancels with the custom cancel label', () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="Approve policy change"
        message="Apply it now?"
        confirmLabel="Approve & apply"
        cancelLabel="Keep pending"
        onConfirm={() => {}}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Keep pending' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Approve & apply' })).toBeInTheDocument();
  });

  it('uses the danger variant for destructive confirmations', () => {
    render(
      <ConfirmDialog
        title="Delete agent?"
        message="Irreversible."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Delete' }).className).toContain('danger');
  });
});
