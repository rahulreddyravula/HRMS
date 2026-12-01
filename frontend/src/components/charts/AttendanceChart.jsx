import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useSelector } from 'react-redux';
import { getThemeChartColors } from '../../styles/theme';

export const AttendanceChart = ({
  data = [],
  title = 'Attendance Overview',
  subtitle = 'Breakdown by attendance status',
}) => {
  const themeKey = useSelector((state) => `${state.ui.themeMode}-${state.ui.themeAccent}`);
  const colors = getThemeChartColors();

  const statusColors = {
    Present: colors.success,
    Late: colors.warning,
    'Half Day': colors.primary,
    Absent: colors.danger,
    'On Leave': colors.muted,
  };

  return (
    <div key={themeKey} className="ph-card-padded min-w-0">
      <div className="mb-4">
        <h3 className="ph-section-title">{title}</h3>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-muted">
          No attendance records logged for this period.
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={256}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: colors.muted }}
                axisLine={{ stroke: colors.border }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: colors.muted }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.ink,
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="count" name="Records" radius={[6, 6, 0, 0]}>
                {data.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={statusColors[entry.name] || colors.primary}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default AttendanceChart;
