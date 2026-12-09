import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cockpit from 'cockpit';
import { AuditLog } from '../AuditLog';

const envelope = (data: unknown) => JSON.stringify({
  success: true,
  data,
  timestamp: '',
  request_id: '',
});

const auditLog = {
  items: [
    {
      id: 1,
      timestamp: '2026-12-01T09:30:00Z',
      actor: 'admin',
      action: 'update_policy',
      resource: 'policy/policy-1',
      source_ip: '127.0.0.1',
      user_agent: null,
      result: 'SUCCESS',
      previous_hash: '0'.repeat(64),
      entry_hash: 'a'.repeat(64),
      severity: 'INFO',
    },
  ],
  page: 1,
  page_size: 25,
  total_items: 1,
  total_pages: 1,
};

const chainVerified = { verified: true, total_entries: 42 };

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuditLog />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cockpit.__resetMock();
  cockpit.__setMockRoute('/api/audit-log', envelope(auditLog));
  cockpit.__setMockRoute('/api/audit-log/verify', envelope(chainVerified));
});

describe('AuditLog', () => {
  it('lists audit entries with actor, action, and resource', async () => {
    renderPage();

    expect(await screen.findByText('update policy')).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByText('policy/policy-1')).toBeInTheDocument();
  });

  it('shows the verified hash chain banner (FR-061)', async () => {
    renderPage();

    expect(await screen.findByText('Chain Verified')).toBeInTheDocument();
    expect(screen.getByText(/42 entries/)).toBeInTheDocument();
  });

  it('shows the broken chain banner with the reason', async () => {
    cockpit.__setMockRoute('/api/audit-log/verify', 'not json');

    renderPage();

    const banner = await screen.findByText('Chain Broken');
    expect(banner).toBeInTheDocument();
    expect(screen.getByText(/Chain verification request failed/)).toBeInTheDocument();
  });

  it('filters the list by severity (FR-042)', async () => {
    renderPage();

    await screen.findByText('update policy');
    fireEvent.change(screen.getByLabelText('Filter by severity'), { target: { value: 'CRITICAL' } });

    await waitFor(() =>
      expect(cockpit.__getLastGetPath()).toBe('/api/audit-log?severity=CRITICAL&page=1&page_size=25'));
  });

  it('exports the audit log as csv and json (FR-042)', async () => {
    cockpit.__setMockRoute('/api/audit-log/export', 'timestamp,actor\n');
    renderPage();

    await screen.findByText('update policy');
    fireEvent.click(screen.getByText('Export CSV'));

    await waitFor(() =>
      expect(cockpit.__getLastGetPath()).toBe('/api/audit-log/export?format=csv'));
    fireEvent.click(screen.getByText('Export JSON'));

    await waitFor(() =>
      expect(cockpit.__getLastGetPath()).toBe('/api/audit-log/export?format=json'));
  });

  it('surfaces export failures', async () => {
    renderPage();

    await screen.findByText('update policy');
    cockpit.__setMockFailure('/api/audit-log/export');
    fireEvent.click(screen.getByText('Export CSV'));

    expect(await screen.findByText('Failed to export the audit log as CSV')).toBeInTheDocument();
  });
});
