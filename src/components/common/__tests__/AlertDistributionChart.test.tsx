import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { AlertDistributionChart } from '../AlertDistributionChart';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

function renderChart() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AlertDistributionChart />
    </QueryClientProvider>,
  );
}

function sliceTitles(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('title')).map((title) => title.textContent ?? '');
}

beforeEach(() => {
  cockpit.__resetMock();
});

describe('AlertDistributionChart', () => {
  it('renders one slice per severity with counts', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({
      items: [
        { id: 'a1', severity: 'critical' },
        { id: 'a2', severity: 'critical' },
        { id: 'a3', severity: 'warning' },
      ],
    }));

    const { container } = renderChart();

    expect(await screen.findByText('Critical')).toBeInTheDocument();
    expect(container.querySelectorAll('path')).toHaveLength(2);
    expect(sliceTitles(container)).toContain('Critical: 2');
    expect(sliceTitles(container)).toContain('Warning: 1');
  });

  it('regroups slices when another dimension is selected', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({
      items: [
        { id: 'a1', severity: 'critical', type: 'attestation_failure' },
        { id: 'a2', severity: 'warning', type: 'cert_expiry' },
      ],
    }));

    const { container } = renderChart();
    await screen.findByText('Critical');

    fireEvent.click(screen.getByRole('button', { name: 'type' }));

    expect(await screen.findByText('Attestation Failure')).toBeInTheDocument();
    expect(container.querySelectorAll('path')).toHaveLength(2);
    expect(sliceTitles(container)).toContain('Cert Expiry: 1');
  });

  it('renders a full circle when all alerts share one category', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({
      items: [{ id: 'a1', severity: 'critical' }],
    }));

    const { container } = renderChart();

    expect(await screen.findByText('Critical')).toBeInTheDocument();
    const paths = container.querySelectorAll('path');
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute('d')?.match(/A 80 80/g)).toHaveLength(2);
    expect(sliceTitles(container)).toContain('Critical: 1');
  });

  it('groups alerts without a severity under unknown', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({
      items: [{ id: 'a1' }],
    }));

    const { container } = renderChart();

    expect(await screen.findByText('Unknown')).toBeInTheDocument();
    expect(container.querySelector('path')?.getAttribute('fill')).toBe('#bdbdbd');
    expect(sliceTitles(container)).toContain('Unknown: 1');
  });

  it('renders an empty state without alerts', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({ items: [] }));

    renderChart();

    expect(await screen.findByText('No alert data to display')).toBeInTheDocument();
  });

  // FR-115: the type dimension covers the threshold_breach and
  // agent_unresponsive categories with their dedicated colors.
  it('colors the FR-115 threshold_breach and agent_unresponsive type slices', async () => {
    cockpit.__setMockRoute('/api/alerts', envelope({
      items: [
        { id: 'a1', severity: 'critical', type: 'threshold_breach' },
        { id: 'a2', severity: 'warning', type: 'agent_unresponsive' },
      ],
    }));

    const { container } = renderChart();
    await screen.findByText('Critical');

    fireEvent.click(screen.getByRole('button', { name: 'type' }));

    expect(await screen.findByText('Threshold Breach')).toBeInTheDocument();
    const fills = Array.from(container.querySelectorAll('path')).map((p) => p.getAttribute('fill'));
    expect(fills).toContain('#a61e4d');
    expect(fills).toContain('#c5221f');
  });
});
