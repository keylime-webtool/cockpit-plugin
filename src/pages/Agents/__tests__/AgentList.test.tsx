import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { ToastProvider } from '@/components/notifications/ToastProvider';
import { AgentList } from '../AgentList';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const agents = {
  items: [
    {
      id: 'agent-1',
      ip: '192.0.2.10',
      port: 9002,
      state: 'PASS',
      attestation_mode: 'Push',
      last_attestation: '2026-12-01T10:00:00Z',
      failure_count: 0,
    },
    {
      id: 'agent-2',
      ip: '192.0.2.11',
      port: 9002,
      state: 'FAIL',
      attestation_mode: 'Push',
      last_attestation: '2026-12-01T10:00:00Z',
      failure_count: 3,
    },
  ],
  page: 1,
  page_size: 50,
  total_items: 2,
  total_pages: 1,
};

const bulkResult = {
  action: 'delete',
  total: 2,
  succeeded: 2,
  failed: 0,
  registration: { requested: true, succeeded: 2, failed: 0, failures: [] },
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AgentList />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

async function selectAgents(ids: string[]) {
  for (const id of ids) {
    fireEvent.click(await screen.findByRole('checkbox', { name: `Select agent ${id}` }));
  }
}

async function confirmBulkDelete() {
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  return dialog;
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.location.options = {};
  cockpit.__setMockRoute('/api/agents', envelope(agents));
  cockpit.__setMockRoute('/api/agents/bulk', envelope(bulkResult));
  useCockpitAuth.setState({ role: 'admin', initialized: true });
});

describe('AgentList — bulk Delete (FR-016 / FR-019)', () => {
  it('renders the bulk toolbar with a disabled Delete button for Admin', async () => {
    renderPage();

    expect(await screen.findByText('agent-1')).toBeInTheDocument();
    expect(screen.getByText('0 agents selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('does not render the bulk toolbar for non-Admin roles (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    expect(await screen.findByText('agent-1')).toBeInTheDocument();
    expect(screen.queryByLabelText('Bulk actions')).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Select all agents' })).toBeNull();
  });

  it('enables Delete once rows are selected and sends every checked id', async () => {
    renderPage();

    await selectAgents(['agent-1', 'agent-2']);
    expect(screen.getByText('2 agents selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveAttribute('aria-disabled', 'true');

    await confirmBulkDelete();

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/agents/bulk'));
    expect(cockpit.__getLastPostBody()).toBe('{"agent_ids":["agent-1","agent-2"],"action":"delete"}');
    expect(await screen.findByText('2 agents removed from the Keylime Verifier.')).toBeInTheDocument();
  });

  it('shows an error toast and keeps the selection on API failure', async () => {
    cockpit.__setMockRoute('/api/agents/bulk', JSON.stringify({
      success: false,
      error: 'bulk delete rejected',
      timestamp: '',
      request_id: '',
    }));

    renderPage();

    await selectAgents(['agent-1']);
    await confirmBulkDelete();

    expect(await screen.findByText('Bulk delete failed')).toBeInTheDocument();
    expect(screen.getByText('bulk delete rejected')).toBeInTheDocument();
    expect(screen.getByText('1 agent selected')).toBeInTheDocument();
  });
});

describe('AgentList — bulk Delete chained Registrar removal (FR-109)', () => {
  it('offers the registration-removal checkbox unchecked by default with the explanatory text', async () => {
    renderPage();

    await selectAgents(['agent-1']);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');

    const checkbox = within(dialog).getByLabelText('Also delete Registrar registration') as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(within(dialog).getByText('A removed registration requires the agent to re-register with the Registrar before it can be re-attested.')).toBeInTheDocument();
  });

  it('unchecked confirm sends no remove_registration flag for the whole selection', async () => {
    renderPage();

    await selectAgents(['agent-1', 'agent-2']);
    await confirmBulkDelete();

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/agents/bulk'));
    expect(cockpit.__getLastPostBody()).toBe('{"agent_ids":["agent-1","agent-2"],"action":"delete"}');
  });

  it('checked confirm sends remove_registration for the whole selection', async () => {
    renderPage();

    await selectAgents(['agent-1', 'agent-2']);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(cockpit.__getLastPostPath()).toBe('/api/agents/bulk');
      expect(cockpit.__getLastPostBody()).toBe('{"agent_ids":["agent-1","agent-2"],"action":"delete","remove_registration":true}');
    });
    expect(await screen.findByText('2 agents removed from the Keylime Verifier and their registrations were removed from the Registrar.')).toBeInTheDocument();
  });

  it('summarizes partial Registrar-deletion failures per the FR-016 pattern', async () => {
    cockpit.__setMockRoute('/api/agents/bulk', envelope({
      action: 'delete',
      total: 2,
      succeeded: 2,
      failed: 0,
      registration: {
        requested: true,
        succeeded: 1,
        failed: 1,
        failures: [{ agent_id: 'agent-2', reason: 'registrar unreachable' }],
      },
    }));

    renderPage();

    await selectAgents(['agent-1', 'agent-2']);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('Also delete Registrar registration'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Registrar registrations not fully removed')).toBeInTheDocument();
    expect(screen.getByText(/Registrar registration removal: 1 succeeded, 1 failed/)).toBeInTheDocument();
    expect(screen.getByText(/agent-2: registrar unreachable/)).toBeInTheDocument();
  });
});
