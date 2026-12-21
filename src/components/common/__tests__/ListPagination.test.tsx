import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ListPagination } from '../ListPagination';

function renderFooter(overrides?: Partial<Parameters<typeof ListPagination>[0]>) {
  const props = {
    page: 2,
    pageSize: 5,
    totalItems: 12,
    totalPages: 3,
    onPageChange: vi.fn(),
    itemLabel: 'failures',
    ...overrides,
  };
  render(<ListPagination {...props} />);
  return props;
}

describe('ListPagination (FR-111)', () => {
  it('renders the result-range summary and page indicator', () => {
    renderFooter();

    expect(screen.getByText('Showing 6-10 of 12 failures | Page 2 of 3')).toBeInTheDocument();
  });

  it('enables only the valid navigation buttons on a middle page', () => {
    renderFooter();

    expect(screen.getByRole('button', { name: 'First' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Last' })).not.toBeDisabled();
  });

  it('disables First and Previous on the first page', () => {
    renderFooter({ page: 1 });

    expect(screen.getByRole('button', { name: 'First' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Last' })).not.toBeDisabled();
  });

  it('disables Next and Last on the last page', () => {
    renderFooter({ page: 3 });

    expect(screen.getByRole('button', { name: 'First' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Last' })).toBeDisabled();
  });

  it('navigates through First/Previous/Next/Last', () => {
    const props = renderFooter();

    fireEvent.click(screen.getByRole('button', { name: 'First' }));
    expect(props.onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(props.onPageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(props.onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Last' }));
    expect(props.onPageChange).toHaveBeenCalledWith(3);
  });

  it('is hidden for an empty result set', () => {
    const { container } = render(
      <ListPagination page={1} pageSize={5} totalItems={0} totalPages={0} onPageChange={() => {}} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('clamps the last visible item to the total', () => {
    renderFooter({ page: 3 });

    expect(screen.getByText('Showing 11-12 of 12 failures | Page 3 of 3')).toBeInTheDocument();
  });
});
