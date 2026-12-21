import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { ToastProvider } from '@/components/notifications/ToastProvider';
import { AgentDetail } from '../AgentDetail';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const agentDetail = {
  id: 'agent-1',
  ip: '192.0.2.10',
  port: 9002,
  state: 'PASS',
  attestation_mode: 'Push',
  last_attestation: '2026-12-01T10:00:00Z',
  failure_count: 1,
  regcount: 2,
  severity_level: 2,
  last_event_id: 'revocation event id',
  accept_tpm_encryption_algs: ['rsa'],
  accept_tpm_hash_algs: ['sha256'],
  accept_tpm_signing_algs: ['rsassa'],
};

const notifications = {
  items: [
    {
      id: 'notification-1',
      keylime_type: 'revocation',
      agent_id: 'agent-1',
      source_channel: 'zeromq',
      event_time: '2026-12-09T10:00:00Z',
      received_at: '2026-12-09T10:00:01Z',
      signature_valid: true,
      dedup_key: 'dedup-1',
      severity: 'critical',
      read_at: null,
      context: { message: 'quote validation failed' },
    },
  ],
  page: 1,
  page_size: 25,
  total_items: 1,
  total_pages: 1,
};

/** Opens the delete dialog and confirms it (FR-105 two-step confirm). */
async function confirmDelete() {
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  return dialog;
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AgentDetail id="agent-1" />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/agents/agent-1', envelope(agentDetail));
  cockpit.__setMockRoute('/api/alerts/notifications', envelope(notifications));
  useCockpitAuth.setState({ role: 'viewer', initialized: true });
});

describe('AgentDetail', () => {
  it('renders the agent fields', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Agent agent-1', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Registration Count')).toBeInTheDocument();
    expect(screen.getByText('rsa')).toBeInTheDocument();
  });

  // FR-099: agent detail surfaces the verifier severity level and the
  // last event id.
  it('renders the last failure event severity and event id', async () => {
    renderPage();

    expect(await screen.findByText('Last Failure Event')).toBeInTheDocument();
    expect(screen.getByText('critical')).toBeInTheDocument();
    expect(screen.getByText('revocation event id')).toBeInTheDocument();
  });

  it('renders dash placeholders when the agent is healthy (FR-099)', async () => {
    cockpit.__setMockRoute('/api/agents/agent-1', envelope({
      ...agentDetail,
      severity_level: null,
      last_event_id: null,
    }));

    renderPage();

    await screen.findByText('Last Failure Event');
    const group = screen.getByText('Severity').closest('div')!;
    expect(group.textContent).toContain('—');
    expect(screen.getByText('Event').closest('div')!.textContent).toContain('—');
  });

  it('renders the recent notifications history for the agent', async () => {
    renderPage();

    expect(await screen.findByText('Recent Notifications')).toBeInTheDocument();
    expect(await screen.findByText('quote validation failed')).toBeInTheDocument();
    await waitFor(() =>
      expect(cockpit.__getLastGetPath()).toBe('/api/alerts/notifications?agent_id=agent-1'));
  });

  it('does not offer mark-read for viewers (SR-003)', async () => {
    renderPage();

    await screen.findByText('quote validation failed');

    expect(screen.queryByRole('button', { name: /Mark notification/ })).toBeNull();
  });

  it('offers mark-read for operators', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Mark notification notification-1 as read' }));

    await waitFor(() => {
      const opts = cockpit.__getLastRequestOptions();
      expect(opts.method).toBe('PUT');
      expect(opts.path).toBe('/api/alerts/notifications/notification-1/read');
    });
  });
});

describe('AgentDetail — Delete action (FR-019)', () => {
  beforeEach(() => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true, registration: 'not_requested' }),
    );
  });

  it('renders the Delete action for Admin', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Agent agent-1', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('hides the Delete action for non-Admin roles (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Agent agent-1', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('confirm calls the delete API, invalidates queries, and navigates back', async () => {
    const goSpy = vi.spyOn(cockpit.location, 'go');
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    // Two-step confirm (FR-105): the API is called only after the
    // dialog confirmation.
    expect(cockpit.__getLastPostPath()).not.toBe('/api/agents/agent-1/actions/delete');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete'));
    expect(goSpy).toHaveBeenCalledWith(['agents']);
    expect(await screen.findByText('Agent agent-1 was removed from the Keylime Verifier.')).toBeInTheDocument();
    goSpy.mockRestore();
  });

  it('shows an error toast with the backend message on failure', async () => {
    cockpit.__setMockRoute('/api/agents/agent-1/actions/delete', JSON.stringify({
      success: false,
      error: 'agent not found on the verifier',
      timestamp: '',
      request_id: '',
    }));
    const goSpy = vi.spyOn(cockpit.location, 'go');
    renderPage();

    await confirmDelete();

    expect(await screen.findByText('Delete failed')).toBeInTheDocument();
    expect(screen.getByText('agent not found on the verifier')).toBeInTheDocument();
    expect(goSpy).not.toHaveBeenCalledWith(['agents']);
    goSpy.mockRestore();
  });

  it('cancelling the dialog does not call the API', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(cockpit.__getLastPostPath()).not.toBe('/api/agents/agent-1/actions/delete');
    expect(screen.queryByText('Delete agent?')).toBeNull();
  });
});

describe('AgentDetail — Delete action chained Registrar removal (FR-109)', () => {
  beforeEach(() => {
    useCockpitAuth.setState({ role: 'admin', initialized: true });
  });

  it('offers the registration-removal checkbox unchecked by default with the explanatory text', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    const checkbox = screen.getByLabelText('Also delete Registrar registration') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(screen.getByText('A removed registration requires the agent to re-register with the Registrar before it can be re-attested.')).toBeInTheDocument();
  });

  it('unchecked confirm sends no remove_registration flag', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true, registration: 'not_requested' }),
    );
    renderPage();

    await confirmDelete();

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete'));
    expect(cockpit.__getLastPostBody()).toBeUndefined();
  });

  it('checked confirm sends remove_registration and reports both deletions', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true, registration: 'removed' }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete');
      expect(cockpit.__getLastPostBody()).toBe('{"remove_registration":true}');
    });
    expect(await screen.findByText('Agent agent-1 was removed from the Keylime Verifier and its registration was removed from the Registrar.')).toBeInTheDocument();
  });

  it('Registrar 404 resolved by the backend is a success without a warning', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true, registration: 'no_registration' }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Agent agent-1 was removed from the Keylime Verifier and its registration was removed from the Registrar.')).toBeInTheDocument();
    expect(screen.queryByText('Registrar registration remains')).toBeNull();
  });

  it('Registrar failure warns about the remaining registration and the retry targets only the Registrar deletion', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({
        verifier_deleted: true,
        registration: 'failed',
        warning: { agent_id: 'agent-1', message: 'registrar could not delete the registration' },
      }),
    );
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete-registration',
      envelope({ registration: 'removed' }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Registrar registration remains')).toBeInTheDocument();
    expect(screen.getByText(/registrar could not delete the registration/)).toBeInTheDocument();

    // FR-109: the retry affordance stays in the (non auto-dismissing)
    // toast and targets the Registrar deletion endpoint only.
    fireEvent.click(await screen.findByRole('button', { name: 'Retry Registrar deletion' }));

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/agents/agent-1/actions/delete-registration'));
    expect(await screen.findByText('Registrar registration removed')).toBeInTheDocument();
  });

  it('keeps the retry affordance when the Registrar retry fails again', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true, registration: 'failed' }),
    );
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete-registration',
      envelope({ registration: 'failed' }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Retry Registrar deletion' }));

    expect(await screen.findByText('Registrar registration remains')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry Registrar deletion' })).toBeInTheDocument();
  });

  it('never claims a registration removal the backend did not confirm (pre-FR-109 backend)', async () => {
    cockpit.__setMockRoute(
      '/api/agents/agent-1/actions/delete',
      envelope({ verifier_deleted: true }),
    );
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Registrar deletion not confirmed')).toBeInTheDocument();
    expect(screen.queryByText(/registration was removed from the Registrar/)).toBeNull();
  });
});
