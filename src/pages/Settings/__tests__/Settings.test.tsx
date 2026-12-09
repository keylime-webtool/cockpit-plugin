import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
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
});
