export const Skeleton = ({ className = 'h-4 w-full' }) => {
  return <div className={`animate-pulse rounded-md bg-surface-hover ${className}`} />;
};

export const TableSkeleton = ({ rows = 5, columns = 5 }) => {
  return (
    <div className="ph-table-shell">
      <div className="border-b border-border bg-surface-subtle px-4 py-3">
        <div className="grid grid-cols-5 gap-4">
          {Array.from({ length: columns }).map((_, idx) => (
            <Skeleton key={idx} className="h-3.5 w-20" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-5 gap-4 px-4 py-4">
            {Array.from({ length: columns }).map((__, colIdx) => (
              <Skeleton key={colIdx} className="h-4 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Skeleton;
