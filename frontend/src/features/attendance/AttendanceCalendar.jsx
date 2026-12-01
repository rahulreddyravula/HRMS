import { formatWorkingMinutes } from '../../utils/formatters';

const STATUS_DOT = {
  present: 'bg-success text-white',
  late: 'bg-warning text-white',
  half_day: 'bg-indigo-500 text-white',
  absent: 'bg-danger text-white',
  on_leave: 'bg-slate-500 text-white',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AttendanceCalendar = ({ year, month, records = [] }) => {
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const recordMap = new Map();
  for (const rec of records) {
    if (rec.dateKey) {
      recordMap.set(rec.dateKey, rec);
    }
  }

  const cells = [];
  for (let i = 0; i < firstDayWeekday; i += 1) {
    cells.push({ empty: true, key: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      empty: false,
      key: dateKey,
      day,
      record: recordMap.get(dateKey) || null,
    });
  }

  return (
    <div className="ph-card-padded">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="ph-section-title">
          Monthly Calendar ({year}-{String(month).padStart(2, '0')})
        </h3>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success" /> Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning" /> Late
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Half Day
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-danger" /> Absent
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[540px] grid-cols-7 gap-2 text-center">
          {WEEKDAYS.map((dayName) => (
            <div
              key={dayName}
              className="py-1 text-xs font-semibold uppercase tracking-wide text-muted"
            >
              {dayName}
            </div>
          ))}

          {cells.map((cell) =>
            cell.empty ? (
              <div key={cell.key} className="h-20 rounded-lg bg-surface-subtle/50" />
            ) : (
              <div
                key={cell.key}
                className="flex h-20 flex-col justify-between rounded-lg border border-border bg-surface p-2 text-left"
              >
                <span className="text-xs font-semibold text-ink">{cell.day}</span>
                {cell.record ? (
                  <div>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                        STATUS_DOT[cell.record.status] || 'bg-surface-hover text-ink'
                      }`}
                    >
                      {cell.record.status.replace('_', ' ')}
                    </span>
                    <p className="mt-0.5 truncate text-[10px] text-muted">
                      {formatWorkingMinutes(cell.record.totalWorkingMinutes)}
                    </p>
                  </div>
                ) : (
                  <span className="text-[10px] text-muted/60">—</span>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

export default AttendanceCalendar;
