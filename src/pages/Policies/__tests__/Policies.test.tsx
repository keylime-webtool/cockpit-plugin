import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { ToastProvider } from '@/components/notifications/ToastProvider';
import { Policies } from '../Policies';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const policies = [
  {
    id: 'policy-1',
    name: 'Strict IMA',
    kind: 'ima',
    version: 2,
    checksum: 'abcdef1234567890',
    assigned_agents: 3,
    updated_at: '2026-12-01T10:00:00Z',
    updated_by: 'admin',
    content: 'sha256:aaa\n',
  },
  {
    id: 'policy-2',
    name: 'Boot Baseline',
    kind: 'measured_boot',
    version: 1,
    checksum: '',
    assigned_agents: 1,
    updated_at: '2026-12-02T10:00:00Z',
    updated_by: 'admin',
    content: null,
  },
];

const versions = [
  { ...policies[0], version: 1, updated_at: '2026-11-01T10:00:00Z' },
  { ...policies[0], version: 2, updated_at: '2026-12-01T10:00:00Z' },
];

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Policies />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/policies', envelope(policies));
  cockpit.__setMockRoute('/api/policies/policy-1/versions', envelope(versions));
  cockpit.__setMockRoute('/api/policies/policy-1/diff', envelope('- sha256:aaa\n+ sha256:bbb'));
  useCockpitAuth.setState({ role: 'viewer', initialized: true });
});

describe('Policies', () => {
  it('renders the policies with kind badges, truncated checksums, and last updated', async () => {
    renderPage();

    expect(await screen.findByText('Strict IMA')).toBeInTheDocument();
    expect(screen.getByText('IMA')).toBeInTheDocument();
    expect(screen.getByText('Measured Boot')).toBeInTheDocument();
    expect(screen.getByText('abcdef123456...')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Last Updated')).toBeInTheDocument();
    expect(screen.getByText('2026-12-02T10:00:00Z')).toBeInTheDocument();
  });

  it('filters policies client-side by name', async () => {
    renderPage();

    await screen.findByText('Strict IMA');
    fireEvent.change(screen.getByLabelText('Search policies'), { target: { value: 'boot' } });

    expect(screen.queryByText('Strict IMA')).toBeNull();
    expect(screen.getByText('Boot Baseline')).toBeInTheDocument();
  });

  it('deduplicates policies with the same id', async () => {
    cockpit.__setMockRoute('/api/policies', envelope([...policies, policies[0]]));

    renderPage();

    expect(await screen.findAllByText('Strict IMA')).toHaveLength(1);
  });

  it('hides write buttons and row actions for viewers (SR-003)', async () => {
    renderPage();

    await screen.findByText('Strict IMA');

    expect(screen.queryByText('New Policy')).toBeNull();
    expect(screen.queryByText('Import')).toBeNull();
    // The read-only history stays available to viewers.
    expect(screen.getByRole('button', { name: 'Version history of policy Strict IMA' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit policy Strict IMA' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete policy Strict IMA' })).toBeNull();
  });

  it('hides write buttons and row actions for operators (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    await screen.findByText('Strict IMA');

    expect(screen.queryByText('New Policy')).toBeNull();
    expect(screen.queryByText('Import')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit policy Strict IMA' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete policy Strict IMA' })).toBeNull();
  });

  it('renders an error state when the policy list cannot be loaded', async () => {
    cockpit.__setMockFailure('/api/policies');

    renderPage();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('alert').textContent).toContain('/api/policies');
  });
});

describe('Policies — create/import (FR-034)', () => {
  beforeEach(() => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
  });

  it('opens the create modal when New Policy is clicked by an admin', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('New Policy'));

    expect(await screen.findByRole('dialog', { name: 'New Policy' })).toBeInTheDocument();
  });

  it('opens the import modal when Import is clicked by an admin', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('Import'));

    const dialog = await screen.findByRole('dialog', { name: 'Import Policy' });
    expect(within(dialog).getByLabelText('Policy content file')).toBeInTheDocument();
  });

  it('populates the content field from a picked import file', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('Import'));
    const dialog = await screen.findByRole('dialog', { name: 'Import Policy' });
    const fileInput = within(dialog).getByLabelText('Policy content file') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [new File(['sha256:xyz'], 'allowlist.txt')] } });

    await waitFor(() =>
      expect(within(dialog).getByLabelText('Policy content')).toHaveValue('sha256:xyz'));
  });

  it('creates a policy on submit and shows a success toast', async () => {
    cockpit.__setMockRoute('/api/policies', envelope(policies));
    cockpit.__setMockRoute('/api/policies', envelope(policies));
    renderPage();

    fireEvent.click(await screen.findByText('New Policy'));
    const dialog = await screen.findByRole('dialog', { name: 'New Policy' });
    fireEvent.change(within(dialog).getByLabelText('Policy name'), { target: { value: 'New Allowlist' } });
    fireEvent.change(within(dialog).getByLabelText('Policy content'), { target: { value: 'sha256:abc' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Policy' }));

    await waitFor(() => {
      expect(cockpit.__getLastPostPath()).toBe('/api/policies');
      expect(JSON.parse(cockpit.__getLastPostBody()!)).toEqual({
        name: 'New Allowlist',
        kind: 'ima',
        content: 'sha256:abc',
      });
    });
    expect(await screen.findByText('Policy created')).toBeInTheDocument();
  });

  it('requires a policy name before submitting', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('New Policy'));
    const dialog = await screen.findByRole('dialog', { name: 'New Policy' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Policy' }));

    expect(await within(dialog).findByText('Policy name is required.')).toBeInTheDocument();
    expect(cockpit.__getLastPostPath()).not.toBe('/api/policies');
  });

  it('shows an error toast with the backend message when create fails', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('New Policy'));
    // Make the create POST fail once the modal is open.
    cockpit.__setMockRoute('/api/policies', JSON.stringify({
      success: false,
      error: 'policy already exists',
      timestamp: '',
      request_id: '',
    }));
    const dialog = await screen.findByRole('dialog', { name: 'New Policy' });
    fireEvent.change(within(dialog).getByLabelText('Policy name'), { target: { value: 'New Allowlist' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Policy' }));

    expect(await screen.findByText('Failed to create policy')).toBeInTheDocument();
    expect(screen.getByText('policy already exists')).toBeInTheDocument();
  });
});

describe('Policies — edit and approve (FR-034)', () => {
  beforeEach(() => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
    cockpit.__setMockRoute('/api/policies/policy-1', envelope({
      id: 'change-1',
      policy_id: 'policy-1',
      status: 'pending_approval',
      previous_version: 2,
      proposed_version: 3,
    }));
    cockpit.__setMockRoute('/api/policies/changes/change-1/approve', envelope({
      id: 'change-1',
      status: 'approved',
    }));
  });

  it('stages an edit and approves the returned change', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit policy Strict IMA' });
    fireEvent.change(within(dialog).getByLabelText('Policy content'), { target: { value: 'sha256:bbb' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Change' }));

    await waitFor(() => {
      const opts = cockpit.__getLastRequestOptions();
      expect(opts.method).toBe('PUT');
      expect(opts.path).toBe('/api/policies/policy-1');
      expect(JSON.parse(opts.body as string)).toEqual({ content: 'sha256:bbb' });
    });

    const approveDialog = await screen.findByRole('dialog', { name: 'Approve policy change' });
    fireEvent.click(within(approveDialog).getByRole('button', { name: 'Approve & apply' }));

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/policies/changes/change-1/approve'));
    expect(await screen.findByText('Change applied')).toBeInTheDocument();
  });

  it('keeps the change pending when approval is deferred', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit policy Strict IMA' });
    fireEvent.change(within(dialog).getByLabelText('Policy content'), { target: { value: 'sha256:bbb' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Change' }));

    const approveDialog = await screen.findByRole('dialog', { name: 'Approve policy change' });
    fireEvent.click(within(approveDialog).getByRole('button', { name: 'Keep pending' }));

    expect(await screen.findByText('Change staged')).toBeInTheDocument();
    expect(screen.getByText(/remains pending approval/)).toBeInTheDocument();
  });

  it('shows an error toast when staging the change fails', async () => {
    cockpit.__setMockRoute('/api/policies/policy-1', JSON.stringify({
      success: false,
      error: 'policy not found',
      timestamp: '',
      request_id: '',
    }));
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit policy Strict IMA' });
    fireEvent.change(within(dialog).getByLabelText('Policy content'), { target: { value: 'sha256:bbb' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Change' }));

    expect(await screen.findByText('Failed to stage policy change')).toBeInTheDocument();
    expect(screen.getByText('policy not found')).toBeInTheDocument();
  });

  it('requires non-empty content before staging', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit policy Boot Baseline' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit policy Boot Baseline' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Change' }));

    expect(await within(dialog).findByText('Policy content must not be empty.')).toBeInTheDocument();
  });
});

describe('Policies — delete (FR-034, SR-003)', () => {
  beforeEach(() => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
    cockpit.__setMockRoute('/api/policies/policy-1', envelope(null));
  });

  it('deletes a policy after confirmation and reports the audit result', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete policy?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      const opts = cockpit.__getLastRequestOptions();
      expect(opts.method).toBe('DELETE');
      expect(opts.path).toBe('/api/policies/policy-1');
    });
    expect(await screen.findByText('Policy deleted')).toBeInTheDocument();
  });

  it('cancelling the delete dialog leaves the policy intact', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete policy?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    const opts = cockpit.__getLastRequestOptions();
    expect(opts.method ?? '').not.toBe('DELETE');
  });
});

describe('Policies — version history, diff, rollback (FR-035)', () => {
  beforeEach(() => {
    cockpit.__setMockRoute('/api/policies/policy-1/rollback/1', envelope({ ...policies[0], version: 1 }));
  });

  it('shows the version history to viewers without rollback actions (SR-003)', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Version history of policy Strict IMA' }));

    const dialog = await screen.findByRole('dialog', { name: 'Version history of policy Strict IMA' });
    expect(await within(dialog).findByText('2 (current)')).toBeInTheDocument();
    expect(within(dialog).getByText('1')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Roll Back' })).toBeNull();
  });

  it('computes the diff between two versions (FR-035)', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Version history of policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Version history of policy Strict IMA' });

    await waitFor(() => expect(within(dialog).getByLabelText('Version diff')).toBeInTheDocument());
    expect(within(dialog).getByLabelText('Version diff').textContent).toContain('+ sha256:bbb');
  });

  it('rolls back to a non-current version after confirmation (FR-035, SR-003)', async () => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Version history of policy Strict IMA' }));
    const dialog = await screen.findByRole('dialog', { name: 'Version history of policy Strict IMA' });

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Roll Back' }));
    const confirmDialog = await screen.findByRole('dialog', { name: 'Roll back policy' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Roll Back' }));

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/policies/policy-1/rollback/1'));
    expect(await screen.findByText('Policy rolled back')).toBeInTheDocument();
  });
});
