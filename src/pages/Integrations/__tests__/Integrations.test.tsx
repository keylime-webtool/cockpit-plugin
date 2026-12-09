import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { useVisualizationStore } from '@/store/visualizationStore';
import { Integrations } from '../Integrations';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const services = [
  { name: 'Verifier', endpoint: 'http://verifier:8888', status: 'up', latency_ms: 12 },
  { name: 'Registrar', endpoint: 'http://registrar:8888', status: 'down' },
];

const productionSettings = envelope({
  verifier_url: 'https://localhost:8881',
  registrar_url: 'https://localhost:8891',
});

const mockSettings = envelope({
  verifier_url: 'http://localhost:3000',
  registrar_url: 'http://localhost:3001',
});

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <Integrations />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/integrations/status', envelope(services));
  cockpit.__setMockRoute('/api/settings/keylime', productionSettings);
  useCockpitAuth.setState({ role: 'viewer', initialized: true });
  useVisualizationStore.setState({ integrationsViewMode: 'topology' });
});

describe('Integrations', () => {
  it('defaults to the topology view with the backend node and services', async () => {
    renderPage();

    expect(await screen.findByText('keylime-webtool-backend')).toBeInTheDocument();
    expect(await screen.findByText('Verifier')).toBeInTheDocument();
    expect(screen.getByText('Registrar')).toBeInTheDocument();
    expect(screen.getByText('http://verifier:8888')).toBeInTheDocument();
    expect(screen.getByText('12ms')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Service topology diagram' })).toBeInTheDocument();
  });

  it('lists every service next to the backend entry in list view', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'List View' }));

    expect(await screen.findByText('Verifier')).toBeInTheDocument();
    expect(screen.getByText('keylime-webtool-backend')).toBeInTheDocument();
    expect(screen.getByText('Registrar')).toBeInTheDocument();
    expect(screen.getByText('http://verifier:8888')).toBeInTheDocument();
    expect(screen.getByText('12 ms')).toBeInTheDocument();
    expect(screen.getByText('DOWN')).toBeInTheDocument();
  });

  it('reports the backend as down when the status query fails', async () => {
    cockpit.__setMockRoute('/api/integrations/status', 'not json');

    renderPage();

    expect(await screen.findByText('Backend unavailable')).toBeInTheDocument();
    expect(screen.getByText('keylime-webtool-backend')).toBeInTheDocument();
    expect(screen.queryByText('Verifier')).toBeNull();
  });

  // FR-086: the SSH Connect action renders only in Production
  // environment mode and for Operator+ roles.
  it('renders the SSH action for operators in production mode', async () => {
    useCockpitAuth.setState({ role: 'operator' });

    renderPage();

    expect(await screen.findByRole('button', { name: 'SSH to Verifier' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SSH to Registrar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SSH to keylime-webtool-backend' })).toBeInTheDocument();
  });

  it('does not render the SSH action for viewers', async () => {
    renderPage();

    await screen.findByText('keylime-webtool-backend');

    expect(screen.queryByRole('button', { name: /SSH to/ })).toBeNull();
  });

  it('does not render the SSH action in mock mode', async () => {
    useCockpitAuth.setState({ role: 'operator' });
    cockpit.__setMockRoute('/api/settings/keylime', mockSettings);

    renderPage();

    await screen.findByText('keylime-webtool-backend');
    // While the settings load the mode defaults to production; wait
    // for the mock settings to settle before asserting absence.
    await waitFor(() => expect(screen.queryByRole('button', { name: /SSH to/ })).toBeNull());
  });
});
