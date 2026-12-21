import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { Settings } from '../Settings';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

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
      <Settings />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/settings/keylime', productionSettings);
});

describe('Settings', () => {
  it('loads the saved connection URLs into the form (FR-074)', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('https://localhost:8881'));
    expect(screen.getByLabelText('Registrar URL')).toHaveValue('https://localhost:8891');
  });

  it('auto-detects the production mode from the saved URLs', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('https://localhost:8881'));
    expect(screen.getByRole('button', { name: 'Production' })).toHaveClass('pf-m-selected');
    expect(screen.getByRole('button', { name: 'Mock' })).not.toHaveClass('pf-m-selected');
  });

  it('auto-detects the mock mode from the saved URLs', async () => {
    cockpit.__setMockRoute('/api/settings/keylime', mockSettings);

    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('http://localhost:3000'));
    expect(screen.getByRole('button', { name: 'Mock' })).toHaveClass('pf-m-selected');
  });

  it('populates the URL fields with the mode defaults on switch (FR-074)', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('https://localhost:8881'));
    fireEvent.click(screen.getByRole('button', { name: 'Mock' }));

    expect(screen.getByLabelText('Verifier URL')).toHaveValue('http://localhost:3000');
    expect(screen.getByLabelText('Registrar URL')).toHaveValue('http://localhost:3001');

    fireEvent.click(screen.getByRole('button', { name: 'Production' }));

    expect(screen.getByLabelText('Verifier URL')).toHaveValue('https://localhost:8881');
    expect(screen.getByLabelText('Registrar URL')).toHaveValue('https://localhost:8891');
  });

  it('warns about plaintext http verifier URLs', async () => {
    cockpit.__setMockRoute('/api/settings/keylime', envelope({
      verifier_url: 'http://verifier.example.com:8881',
      registrar_url: 'https://localhost:8891',
    }));

    renderPage();

    expect(await screen.findByText(/Keylime Verifier typically requires HTTPS/)).toBeInTheDocument();
  });

  it('applies the changes with mock seeding for mock mode', async () => {
    cockpit.__setMockRoute('/api/settings/keylime', mockSettings);
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('http://localhost:3000'));
    fireEvent.change(screen.getByLabelText('Registrar URL'), { target: { value: 'http://localhost:3002' } });

    const apply = screen.getByText('Apply Changes');
    expect(apply).toBeEnabled();
    fireEvent.click(apply);

    await waitFor(() => {
      const opts = cockpit.__getLastRequestOptions();
      expect(opts.method).toBe('PUT');
      expect(opts.path).toBe('/api/settings/keylime');
      expect(JSON.parse(opts.body as string)).toEqual({
        verifier_url: 'http://localhost:3000',
        registrar_url: 'http://localhost:3002',
        seed_mock_data: true,
      });
    });
    expect(await screen.findByText('Settings applied')).toBeInTheDocument();
  });

  it('reports a failure when applying fails', async () => {
    cockpit.__setMockRoute('/api/settings/keylime', mockSettings);
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('http://localhost:3000'));
    // The GET already resolved; make the PUT fail now.
    cockpit.__setMockFailure('/api/settings/keylime');
    fireEvent.change(screen.getByLabelText('Registrar URL'), { target: { value: 'http://localhost:3002' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Changes' }));

    expect(await screen.findByText('Failed to apply settings')).toBeInTheDocument();
  });

  it('keeps Apply disabled until a URL changes', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByLabelText('Verifier URL')).toHaveValue('https://localhost:8881'));

    expect(screen.getByRole('button', { name: 'Apply Changes' })).toBeDisabled();
  });

  it('shows the admin required message for non-admin on alert thresholds (SR-003)', async () => {
    useCockpitAuth.setState({ role: 'viewer', initialized: true });

    renderPage();

    expect(await screen.findByText('Alert Thresholds')).toBeInTheDocument();
    expect(screen.getByText('Admin access required')).toBeInTheDocument();
    expect(screen.getByText('You are logged in as viewer. Contact an admin to change alert thresholds.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Attestation success-rate floor')).toBeNull();
  });

  describe('Alert Thresholds (FR-011)', () => {
    beforeEach(() => {
      useCockpitAuth.setState({ role: 'admin', initialized: true });
    });

    it('shows the thresholds form with the FR-011 defaults for admin', async () => {
      renderPage();

      expect(await screen.findByText('Alert Thresholds')).toBeInTheDocument();
      expect(screen.getByLabelText('Attestation success-rate floor')).toHaveValue(99);
      expect(screen.getByLabelText('Latency ceiling factor')).toHaveValue(2);
      expect(screen.getByLabelText('Certificate expiry warning window')).toHaveValue(30);
      expect(screen.getByLabelText('Consecutive failure count')).toHaveValue(3);
      expect(screen.getByLabelText('Consecutive timeout count')).toHaveValue(3);
      expect(screen.getByLabelText('Revocation events in a rolling 24-hour window')).toHaveValue(5);
      expect(screen.getByRole('button', { name: 'Apply Thresholds' })).toBeDisabled();
    });

    it('sends the thresholds to PUT /api/alerts/thresholds on apply', async () => {
      cockpit.__setMockRoute('/api/alerts/thresholds', envelope(null));
      renderPage();

      const input = await screen.findByLabelText('Attestation success-rate floor');
      fireEvent.change(input, { target: { value: '95' } });
      fireEvent.click(screen.getByRole('button', { name: 'Apply Thresholds' }));

      await waitFor(() => {
        const opts = cockpit.__getLastRequestOptions();
        expect(opts.method).toBe('PUT');
        expect(opts.path).toBe('/api/alerts/thresholds');
        expect(JSON.parse(opts.body as string)).toEqual({
          attestation_success_rate: 95,
          latency_ceiling_factor: 2,
          cert_expiry_days: 30,
          consecutive_failures: 3,
          consecutive_timeouts: 3,
          revocation_events_24h: 5,
        });
      });
      expect(await screen.findByText('Alert thresholds applied')).toBeInTheDocument();
    });

    it('surfaces the stubbed backend 500 as a not-available-yet state', async () => {
      cockpit.__setMockRoute('/api/alerts/thresholds', JSON.stringify({
        success: false,
        error: 'not implemented',
        timestamp: '',
        request_id: '',
      }));
      renderPage();

      const input = await screen.findByLabelText('Consecutive failure count');
      fireEvent.change(input, { target: { value: '5' } });
      fireEvent.click(screen.getByRole('button', { name: 'Apply Thresholds' }));

      expect(await screen.findByText('Alert threshold configuration is not available yet')).toBeInTheDocument();
      expect(screen.getByText(/FR-011 defaults continue to apply/)).toBeInTheDocument();
    });
  });
});
