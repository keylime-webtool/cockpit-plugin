import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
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
    checksum: 'abcdef1234567890',
    assigned_agents: 3,
    updated_at: '2026-12-01T10:00:00Z',
  },
  {
    id: 'policy-2',
    name: 'Boot Baseline',
    kind: 'measured_boot',
    checksum: '',
    assigned_agents: 1,
    updated_at: '2026-12-02T10:00:00Z',
  },
];

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Policies />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/policies', envelope(policies));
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

  it('does not render management buttons for viewers (SR-003)', async () => {
    renderPage();

    await screen.findByText('Strict IMA');

    expect(screen.queryByText('New Policy')).toBeNull();
    expect(screen.queryByText('Import')).toBeNull();
  });

  it('renders management placeholders for operators (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    await screen.findByText('Strict IMA');

    expect(screen.getByText('New Policy')).toBeInTheDocument();
    expect(screen.getByText('Import')).toBeInTheDocument();
  });
});
