import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { Alerts } from '../Alerts';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const summary = { critical: 2, warnings: 1, info: 3, active_alerts: 4, active_critical: 1 };

const alerts = {
  items: [
    {
      id: 'alert-1',
      type: 'attestation_failure',
      severity: 'critical',
      state: 'new',
      description: 'Agent quote validation failed',
      affected_agents: ['agent-1'],
      created_timestamp: '2026-12-01T09:00:00Z',
      escalation_count: 0,
    },
    {
      id: 'alert-2',
      type: 'agent_unresponsive',
      severity: 'warning',
      state: 'resolved',
      description: 'Agent stopped responding',
      affected_agents: ['agent-2'],
      created_timestamp: '2026-12-01T08:00:00Z',
      escalation_count: 2,
    },
  ],
  page: 1,
  page_size: 25,
  total_items: 2,
  total_pages: 1,
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Alerts />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/alerts/summary', envelope(summary));
  cockpit.__setMockRoute('/api/alerts', envelope(alerts));
  cockpit.location.options = {};
  useCockpitAuth.setState({ role: 'viewer', initialized: true });
});

describe('Alerts', () => {
  it('renders the summary KPIs and the alert rows', async () => {
    renderPage();

    expect(await screen.findByText('Agent quote validation failed')).toBeInTheDocument();
    expect(screen.getByText('attestation failure')).toBeInTheDocument();
    expect(screen.getByText('agent unresponsive')).toBeInTheDocument();
    expect(screen.getByText('Escalated ×2')).toBeInTheDocument();
  });

  it('applies URL option filters to the list query', async () => {
    cockpit.location.options = { severity: 'critical' };

    renderPage();

    await screen.findByText('Agent quote validation failed');
    expect(cockpit.__getLastGetPath()).toBe('/api/alerts?severity=critical&page=1&per_page=25');
  });

  it('navigates with filters when a filter select changes', async () => {
    const goSpy = vi.spyOn(cockpit.location, 'go');
    renderPage();

    await screen.findByText('Agent quote validation failed');
    fireEvent.change(screen.getByLabelText('Filter by severity'), { target: { value: 'warning' } });

    expect(goSpy).toHaveBeenCalledWith(['alerts'], { severity: 'warning' });
    goSpy.mockRestore();
  });

  it('clears the filters with Show All Alerts', async () => {
    cockpit.location.options = { severity: 'critical' };
    const goSpy = vi.spyOn(cockpit.location, 'go');
    renderPage();

    await screen.findByText('Agent quote validation failed');
    fireEvent.click(screen.getByText('Show All Alerts'));

    expect(goSpy).toHaveBeenCalledWith(['alerts']);
    goSpy.mockRestore();
  });

  // SR-003: lifecycle actions are Operator+ and MUST NOT be rendered
  // for viewers.
  it('does not render lifecycle actions for viewers', async () => {
    renderPage();

    await screen.findByText('Agent quote validation failed');

    expect(screen.queryByText('Acknowledge')).toBeNull();
    expect(screen.queryByText('Actions')).toBeNull();
  });

  it('renders the valid lifecycle actions per state for operators (FR-047)', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    await screen.findByText('Agent quote validation failed');
    // alert-1 is new: all five actions.
    for (const label of ['Acknowledge', 'Investigate', 'Resolve', 'Dismiss', 'Escalate']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('renders no actions for terminal states', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    await screen.findByText('Agent stopped responding');
    // alert-2 is resolved: no action buttons in its row (only the
    // Escalate button of alert-1 may exist).
    const row = screen.getByText('Agent stopped responding').closest('tr')!;
    expect(row.querySelectorAll('button')).toHaveLength(0);
  });

  it('performs an action and refreshes the alerts queries', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    await screen.findByText('Agent quote validation failed');
    fireEvent.click(screen.getAllByText('Acknowledge')[0]);

    await waitFor(() => expect(cockpit.__getLastPostPath()).toBe('/api/alerts/alert-1/acknowledge'));
  });

  it('surfaces backend action errors in a dismissible banner', async () => {
    useCockpitAuth.setState({ role: 'operator' });
    cockpit.__setMockRoute('/api/alerts/alert-1/acknowledge', JSON.stringify({
      success: false,
      error: 'invalid state transition',
      timestamp: '',
      request_id: '',
    }));

    renderPage();

    await screen.findByText('Agent quote validation failed');
    fireEvent.click(screen.getAllByText('Acknowledge')[0]);

    expect(await screen.findByText('invalid state transition')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Dismiss error'));
    await waitFor(() => expect(screen.queryByText('invalid state transition')).toBeNull());
  });
});
