import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import Pagination from './Pagination';
import { TableSkeleton } from './Skeleton';

export const DataTable = ({
  columns = [],
  data = [],
  isLoading = false,
  isError = false,
  errorMessage = '',
  onRetry = null,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyAction = null,
  pagination = null,
  onPageChange = null,
  rowKey = (row) => row._id || row.id,
  onRowClick = null,
}) => {
  if (isLoading) {
    return <TableSkeleton rows={6} columns={Math.min(columns.length || 5, 5)} />;
  }

  if (isError) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="ph-table-shell">
      <div className="overflow-x-auto">
        <table className="ph-table">
          <thead className="ph-thead">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`ph-th ${col.headerClassName || ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="ph-tbody">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={
                  onRowClick
                    ? 'cursor-pointer transition-colors hover:bg-surface-subtle'
                    : 'transition-colors hover:bg-surface-subtle/60'
                }
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`ph-td ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination && onPageChange && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
};

export default DataTable;
