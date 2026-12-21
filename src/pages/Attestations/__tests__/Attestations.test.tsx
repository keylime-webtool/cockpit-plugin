import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useVisualizationStore } from '@/store/visualizationStore';
import { Attestations } from '../Attestations';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const summary = {
  total_successful: 90,
  total_failed: 7,
  total_timed_out: 3,
  average_latency_ms: 120,
  success_rate: 90,
};

const timeline = [
  { hour: '2026-12-01T10:00:00Z', successful: 5, failed: 1, timed_out: 0 },
];

function failureItem(n: number) {
  return {
    agent_id: `agent-${n}`,
    detail: `failure detail ${n}`,
    failure_type: 'quote_invalid',
    severity: 'critical',
    timestamp: '2026-12-01T10:00:00Z',
  };
}

function failurePage(items: unknown[], totalItems: number, page = 1, pageSize = 5) {
  return {
    items,
    page,
    page_size: pageSize,
    total_items: totalItems,
    total_pages: Math.max(1, Math.ceil(totalItems / pageSize)),
  };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Attestations />
    </QueryClientProvider>,
  );
}

function setFailuresRoute(data: unknown) {
  cockpit.__setMockRoute('/api/attestations/failures', envelope(data));
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.location.options = {};
  cockpit.location.path = ['attestations'];
  useVisualizationStore.setState({ failureListPageSize: 5 });
  cockpit.__setMockRoute('/api/attestations/summary', envelope(summary));
  cockpit.__setMockRoute('/api/attestations/timeline', envelope(timeline));
  setFailuresRoute(failurePage([failureItem(1)], 1));
});

describe('Attestations', () => {
  it('renders page title and subtitle', () => {
    renderPage();

    expect(screen.getByText('Attestation Analytics')).toBeInTheDocument();
    expect(screen.getByText('Analyze attestation patterns, failures, and root causes')).toBeInTheDocument();
  });

  it('renders KPI cards with summary data', async () => {
    renderPage();

    expect(await screen.findByText('120ms')).toBeInTheDocument();
    expect(screen.getByText('90')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('90.00%')).toBeInTheDocument();
  });

  it('renders 100.0% for perfect success rate', async () => {
    cockpit.__setMockRoute('/api/attestations/summary', envelope({ ...summary, success_rate: 100 }));

    renderPage();

    expect(await screen.findByText('100.0%')).toBeInTheDocument();
  });

  it('renders exactly one unified Failures list heading (FR-114)', async () => {
    renderPage();

    await screen.findByText('Quote Invalid');
    expect(screen.getAllByText('Failures')).toHaveLength(1);
  });

  it('renders the unified Failures list with failure events (FR-114)', async () => {
    setFailuresRoute(failurePage([failureItem(1), failureItem(2)], 2));

    renderPage();

    expect(await screen.findByText('failure detail 1')).toBeInTheDocument();
    expect(screen.getByText('failure detail 2')).toBeInTheDocument();
  });

  it('serves the Failures list solely from the paginated failures API (FR-114)', async () => {
    renderPage();

    await screen.findByText('failure detail 1');
    expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=1&page_size=5');
  });

  it('never fetches the deprecated flat attestation list (FR-114)', async () => {
    renderPage();

    await screen.findByText('failure detail 1');
    expect(cockpit.__getLastGetPath()).not.toBe('/api/attestations');
  });

  it('renders the FR-082 agent UUID hyperlink for each failure', async () => {
    setFailuresRoute(failurePage([failureItem(1)], 1));
    const goSpy = vi.spyOn(cockpit.location, 'go');

    renderPage();

    fireEvent.click(await screen.findByText('agent-1'));
    expect(goSpy).toHaveBeenCalledWith(['agents', 'agent-1']);
    goSpy.mockRestore();
  });

  describe('FR-110 result-filter toggle cards', () => {
    it('clicking the Failed card applies the failed filter without navigating', async () => {
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByRole('button', { name: /Failed/ }));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { result: 'failed' });
      goSpy.mockRestore();
    });

    it('clicking the Timed Out card applies the timed-out filter', async () => {
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByRole('button', { name: /Timed Out/ }));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { result: 'timed_out' });
      goSpy.mockRestore();
    });

    it('highlights only the active filter card', () => {
      cockpit.location.options = { result: 'failed' };

      renderPage();

      const failedCard = screen.getByRole('button', { name: /Failed/ });
      const timedOutCard = screen.getByRole('button', { name: /Timed Out/ });
      expect(failedCard).toHaveAttribute('aria-pressed', 'true');
      expect(failedCard.className).toContain('pf-m-current');
      expect(timedOutCard).toHaveAttribute('aria-pressed', 'false');
      expect(timedOutCard.className).not.toContain('pf-m-current');
    });

    it('clicking the active card again clears the filter', async () => {
      cockpit.location.options = { result: 'failed' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByRole('button', { name: /Failed/ }));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], {});
      goSpy.mockRestore();
    });

    it('activating Timed Out deactivates a previously active Failed filter', async () => {
      cockpit.location.options = { result: 'failed' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByRole('button', { name: /Timed Out/ }));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { result: 'timed_out' });
      goSpy.mockRestore();
    });

    it('Successful, Avg Latency, and Success Rate cards are not interactive', () => {
      renderPage();

      for (const title of ['Successful', 'Avg Latency', 'Success Rate']) {
        const card = screen.getByText(title).closest("[class*='card']") as HTMLElement;
        expect(card.getAttribute('role')).not.toBe('button');
      }
    });

    it('restores the timed-out filter from the URL on load (FR-084)', async () => {
      cockpit.location.options = { result: 'timed_out' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toContain('result=timed_out');
    });

    it('ignores an unknown ?result= value instead of filtering', async () => {
      cockpit.location.options = { result: 'bogus' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).not.toContain('result=');
    });

    it('scopes the unified Failures request to genuine failures for ?result=failed', async () => {
      cockpit.location.options = { result: 'failed' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=1&page_size=5&result=failed');
    });

    it('scopes the unified Failures request to timeouts for ?result=timed_out', async () => {
      cockpit.location.options = { result: 'timed_out' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=1&page_size=5&result=timed_out');
    });
  });

  describe('FR-113 "Show All" reset control', () => {
    it('is hidden while no result filter is active', () => {
      renderPage();

      expect(screen.queryByText('Show All')).toBeNull();
    });

    it('is displayed for a deep-linked filter', () => {
      cockpit.location.options = { result: 'failed' };

      renderPage();

      expect(screen.getByText('Show All')).toBeInTheDocument();
    });

    it('clears the filter, resets to page 1, and preserves the page size', async () => {
      cockpit.location.options = { result: 'failed', page: '2', page_size: '10' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByText('Show All'));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { page_size: '10' });
      goSpy.mockRestore();
    });
  });

  describe('FR-111 paginated unified Failures list', () => {
    it('requests the first page with the default page size on load', async () => {
      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=1&page_size=5');
    });

    it('offers exactly 5, 10, 25, 50, and 100 entries per page, defaulting to 5', async () => {
      renderPage();

      const select = screen.getByLabelText('Entries per page') as HTMLSelectElement;
      const options = Array.from(select.options).map((o) => o.value);
      expect(options).toEqual(['5', '10', '25', '50', '100']);
      expect(select.value).toBe('5');
    });

    it('selecting 10 requests page_size=10 and resets to page 1', async () => {
      cockpit.location.options = { page: '2' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.change(screen.getByLabelText('Entries per page'), { target: { value: '10' } });

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { page_size: '10' });
      goSpy.mockRestore();
    });

    it('persisting the selected page size across visits to the view (FR-111)', async () => {
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.change(screen.getByLabelText('Entries per page'), { target: { value: '25' } });

      expect(useVisualizationStore.getState().failureListPageSize).toBe(25);
    });

    it('a page_size URL parameter takes precedence over the persisted preference', async () => {
      useVisualizationStore.setState({ failureListPageSize: 25 });
      cockpit.location.options = { page_size: '10' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toContain('page_size=10');
    });

    it('fetches the requested page through the Next/Previous controls', async () => {
      setFailuresRoute(failurePage([failureItem(1)], 12, 2, 5));
      cockpit.location.options = { page: '2' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByText('Next'));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { page: '3' });
      fireEvent.click(screen.getByText('Previous'));
      expect(goSpy).toHaveBeenCalledWith(['attestations'], {});
      goSpy.mockRestore();
    });

    it('jumps to the first and last page through the First/Last controls', async () => {
      cockpit.location.options = { page: '2' };
      setFailuresRoute(failurePage([failureItem(1)], 12, 2, 5));
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByText('First'));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], {});
      fireEvent.click(screen.getByText('Last'));
      expect(goSpy).toHaveBeenCalledWith(['attestations'], { page: '3' });
      goSpy.mockRestore();
    });

    it('renders the pagination footer from backend metadata', async () => {
      setFailuresRoute(failurePage([failureItem(1)], 12, 2, 5));
      cockpit.location.options = { page: '2' };

      renderPage();

      expect(await screen.findByText('Showing 6-10 of 12 failures | Page 2 of 3')).toBeInTheDocument();
    });

    it('changing the FR-110 result filter resets to page 1 and keeps the page size', async () => {
      cockpit.location.options = { result: 'failed', page: '3', page_size: '10' };
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await screen.findByText('failure detail 1');
      fireEvent.click(screen.getByText('Timed Out'));

      expect(goSpy).toHaveBeenCalledWith(['attestations'], { result: 'timed_out', page_size: '10' });
      goSpy.mockRestore();
    });

    it('restores result, page, and page size from the URL on load (FR-084)', async () => {
      cockpit.location.options = { result: 'failed', page: '2', page_size: '10' };

      renderPage();

      await screen.findByText('failure detail 1');
      expect(cockpit.__getLastGetPath()).toBe('/api/attestations/failures?range=24h&page=2&page_size=10&result=failed');
    });

    it('shows the empty state and hides pagination for an empty result set', async () => {
      setFailuresRoute(failurePage([], 0));

      renderPage();

      expect(await screen.findByText('No failures for the selected period')).toBeInTheDocument();
      expect(screen.queryByText(/Page 1 of/)).toBeNull();
    });

    it('moves to the last valid page when the requested page is beyond the end', async () => {
      cockpit.location.options = { page: '9' };
      setFailuresRoute(failurePage([], 12, 9, 5));
      const goSpy = vi.spyOn(cockpit.location, 'go');
      renderPage();

      await waitFor(() => expect(goSpy).toHaveBeenCalledWith(['attestations'], { page: '3' }));
      goSpy.mockRestore();
    });

    it('shows the loading state while the failures page loads', () => {
      renderPage();

      expect(screen.getByText('Loading failures...')).toBeInTheDocument();
    });

    it('shows the error state when the failures request fails', async () => {
      cockpit.__setMockFailure('/api/attestations/failures');

      renderPage();

      expect(await screen.findByText('Failed to load failures')).toBeInTheDocument();
      expect(screen.getByText('Could not reach the Keylime services. Check Settings and Integrations.')).toBeInTheDocument();
    });
  });

  it('keeps the incidents panel as a static placeholder and never calls the incidents endpoints', async () => {
    renderPage();

    expect(await screen.findByText('Correlated Incidents')).toBeInTheDocument();
    expect(screen.getByText('Root cause analysis')).toBeInTheDocument();
    expect(cockpit.__getLastGetPath()).not.toContain('/incidents');
  });
});
