import { Button } from '@patternfly/react-core';

interface ListPaginationProps {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    itemLabel?: string;
}

/**
 * FR-111 list footer: a result-range summary backed by the response's
 * pagination metadata plus First/Previous/Next/Last navigation. Hidden
 * for an empty result set.
 */
export function ListPagination({
  page,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  itemLabel = 'items',
}: ListPaginationProps) {
  if (totalItems === 0) return null;

  const firstVisibleItem = (page - 1) * pageSize + 1;
  const lastVisibleItem = Math.min(page * pageSize, totalItems);

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginTop: '16px' }}>
      <span style={{ fontSize: '14px', color: 'var(--pf-t--global--text--color--subtle, #6a6e73)' }}>
        Showing {firstVisibleItem}-{lastVisibleItem} of {totalItems} {itemLabel} | Page {page} of {totalPages}
      </span>
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button variant="secondary" onClick={() => onPageChange(1)} isDisabled={page <= 1}>
          First
        </Button>
        <Button variant="secondary" onClick={() => onPageChange(page - 1)} isDisabled={page <= 1}>
          Previous
        </Button>
        <Button variant="secondary" onClick={() => onPageChange(page + 1)} isDisabled={page >= totalPages}>
          Next
        </Button>
        <Button variant="secondary" onClick={() => onPageChange(totalPages)} isDisabled={page >= totalPages}>
          Last
        </Button>
      </div>
    </div>
  );
}
