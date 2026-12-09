import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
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

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AgentDetail id="agent-1" />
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
