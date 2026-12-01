import { formatStatusLabel } from '../../utils/formatters';

export const buildAttendanceChartData = (byStatus = {}) => {
  const orderedKeys = ['present', 'late', 'half_day', 'absent', 'on_leave'];
  return orderedKeys
    .filter((key) => byStatus[key] !== undefined)
    .map((key) => ({
      name: formatStatusLabel(key),
      count: byStatus[key] || 0,
    }));
};

export const buildEmployeeGrowthData = (employees = []) => {
  const monthBuckets = new Map();
  for (const emp of employees) {
    if (!emp.joiningDate) continue;
    const d = new Date(emp.joiningDate);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(d);
    const existing = monthBuckets.get(key) || { key, label, count: 0 };
    existing.count += 1;
    monthBuckets.set(key, existing);
  }
  return Array.from(monthBuckets.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-6);
};
