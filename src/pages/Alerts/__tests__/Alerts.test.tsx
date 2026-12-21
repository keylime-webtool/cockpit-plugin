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

describe('Alerts — FR-115 alert model', () => {
  const fr115Alerts = {
    items: [
      {
        id: 'alert-1',
        type: 'threshold_breach',
        severity: 'critical',
        state: 'new',
        description: 'Fleet success rate fell below the floor',
        affected_agents: [],
        created_timestamp: '2026-12-01T09:00:00Z',
        escalation_count: 0,
        source: 'threshold',
        dedup_key: 'fleet:threshold:success_rate',
        occurrence_count: 3,
        last_seen_timestamp: '2026-12-01T09:30:00Z',
        auto_resolved: false,
      },
      {
        id: 'alert-2',
        type: 'attestation_failure',
        severity: 'warning',
        state: 'resolved',
        description: 'Agent failed attestation',
        affected_agents: ['agent-2'],
        created_timestamp: '2026-12-01T08:00:00Z',
        escalation_count: 0,
        source: 'polling',
        auto_resolved: true,
      },
      {
        id: 'alert-3',
        type: 'cert_expiry',
        severity: 'info',
        state: 'new',
        description: 'Legacy alert without FR-115 fields',
        affected_agents: [],
        created_timestamp: '2026-12-01T07:00:00Z',
        escalation_count: 0,
      },
    ],
    page: 1,
    page_size: 25,
    total_items: 3,
    total_pages: 1,
  };

  beforeEach(() => {
    cockpit.__resetMock();
    cockpit.__setMockRoute('/api/alerts/summary', envelope(summary));
    cockpit.__setMockRoute('/api/alerts', envelope(fr115Alerts));
    cockpit.location.options = {};
    useCockpitAuth.setState({ role: 'viewer', initialized: true });
  });

  it('renders the occurrence count as a ×N badge (FR-115)', async () => {
    renderPage();

    expect(await screen.findByText('×3')).toBeInTheDocument();
  });

  it('hides the occurrence badge when the backend omits occurrence_count', async () => {
    renderPage();

    await screen.findByText('Legacy alert without FR-115 fields');
    const row = screen.getByText('Legacy alert without FR-115 fields').closest('tr')!;
    expect(row.textContent).not.toContain('×');
    expect(row.textContent).toContain('—');
  });

  it('renders last_seen_timestamp and tolerates its absence (FR-115)', async () => {
    renderPage();

    const merged = await screen.findByText('Fleet success rate fell below the floor');
    expect(merged.closest('tr')!.textContent).toContain('30'); // 09:30 local-format time
    const legacy = screen.getByText('Legacy alert without FR-115 fields');
    expect(legacy.closest('tr')!.textContent).toContain('—');
  });

  it('renders the source of every alert as a chip (FR-115)', async () => {
    renderPage();

    expect(await screen.findByText('threshold')).toBeInTheDocument();
    expect(screen.getByText('polling')).toBeInTheDocument();
  });

  it('marks auto-resolved alerts as such (FR-049)', async () => {
    renderPage();

    const row = await waitFor(() =>
      screen.getByText('Agent failed attestation').closest('tr')!);
    expect(row.textContent).toContain('Auto-resolved');
  });

  it('offers the threshold_breach type filter (FR-011/FR-115)', async () => {
    renderPage();

    const select = screen.getByLabelText('Filter by type') as HTMLSelectElement;
    const option = Array.from(select.options).find((o) => o.value === 'threshold_breach');
    expect(option).toBeDefined();
    expect(option!.label).toBe('Threshold Breach');
  });

  it('filters by threshold_breach through the URL', async () => {
    cockpit.location.options = { type: 'threshold_breach' };

    renderPage();

    await screen.findByText('Fleet success rate fell below the floor');
    expect(cockpit.__getLastGetPath()).toContain('type=threshold_breach');
  });
});
